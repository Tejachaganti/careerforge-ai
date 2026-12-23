import { useNavigate } from "react-router-dom";
import {
  FiTarget,
  FiFileText,
  FiAward,
  FiCode,
  FiMessageSquare,
  FiArrowRight,
  FiCompass,
  FiCheckCircle,
  FiAlertTriangle,
} from "react-icons/fi";

function CircularProgress({ value, size = 96, strokeWidth = 8, isCalibrating = false }) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clampedValue = typeof value === "number" ? Math.max(0, Math.min(100, value)) : 0;
  const strokeDashoffset = circumference - (clampedValue / 100) * circumference;

  let strokeColor = "#64748b"; // slate
  if (!isCalibrating) {
    if (clampedValue >= 80) strokeColor = "#10b981"; // emerald
    else if (clampedValue >= 65) strokeColor = "#3b82f6"; // blue
    else if (clampedValue >= 45) strokeColor = "#f59e0b"; // amber
    else strokeColor = "#f43f5e"; // rose
  }

  return (
    <div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="transform -rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke="#1e293b"
          strokeWidth={strokeWidth}
          fill="none"
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={strokeColor}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={isCalibrating ? circumference * 0.75 : strokeDashoffset}
          strokeLinecap="round"
          fill="none"
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-1">
        {isCalibrating ? (
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">Calibrating</span>
        ) : (
          <>
            <span className="text-xl font-black text-white leading-none">{clampedValue}%</span>
            <span className="text-[9px] font-semibold text-slate-400 mt-0.5">Readiness</span>
          </>
        )}
      </div>
    </div>
  );
}

export function CareerReadinessHero({ snapshot }) {
  const navigate = useNavigate();

  const readiness = snapshot?.readiness || {};
  const readinessScore = readiness.score;
  const isCalibrating = readinessScore === null || readiness.status === "insufficient_data";

  const targetRole = snapshot?.targetRole;
  const careerGoal = snapshot?.careerGoal || targetRole || "Career Growth";
  const lifecycle = snapshot?.lifecycle || { currentStage: "assess" };
  const currentStage = (lifecycle.currentStage || "assess").toUpperCase();

  const breakdown = readiness.breakdown || {};
  const roleFitScore = snapshot?.roleFit?.score ?? null;

  // 5 verified career dimensions
  const dimensions = [
    {
      id: "skills",
      label: "Skill Readiness",
      icon: FiTarget,
      score: breakdown.skillReadiness ?? roleFitScore ?? null,
      route: "/skill-gap",
      color: "from-blue-500 to-indigo-500",
      helper: "Market & taxonomy alignment",
    },
    {
      id: "resume",
      label: "Profile & Evidence",
      icon: FiFileText,
      score: breakdown.resume ?? null,
      route: "/resume-analyzer",
      color: "from-emerald-500 to-teal-500",
      helper: "ATS & verified projects",
    },
    {
      id: "interview",
      label: "Interview Prep",
      icon: FiAward,
      score: breakdown.interview ?? null,
      route: "/interview-prep",
      color: "from-purple-500 to-violet-500",
      helper: "Technical mock sessions",
    },
    {
      id: "coding",
      label: "Coding Drills",
      icon: FiCode,
      score: breakdown.coding ?? null,
      route: "/coding",
      color: "from-amber-500 to-orange-500",
      helper: "Algorithms & live challenges",
    },
    {
      id: "communication",
      label: "Communication",
      icon: FiMessageSquare,
      score: breakdown.communication ?? null,
      route: "/communication",
      color: "from-cyan-500 to-blue-500",
      helper: "Verbal fluency & clarity",
    },
  ];

  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B0F19] via-[#0f172a] to-[#1e1b4b] text-white p-6 md:p-8 border border-slate-800 shadow-xl">
      {/* Ambient background glows */}
      <div className="absolute -top-24 -right-24 w-80 h-80 bg-indigo-600/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-24 -left-24 w-80 h-80 bg-blue-600/15 rounded-full blur-3xl pointer-events-none" />

      <div className="relative z-10 space-y-6">
        {/* Top bar: Stage pill, Target role title, Gauge */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-slate-800/80">
          <div className="space-y-2.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-indigo-400 bg-indigo-950/70 border border-indigo-800/60 px-2.5 py-0.5 rounded-full flex items-center gap-1.5">
                <FiCompass className="text-indigo-400" />
                STAGE: {currentStage}
              </span>
              <span className="text-[10px] font-bold text-slate-400 bg-slate-900/80 border border-slate-800 px-2.5 py-0.5 rounded-full">
                {isCalibrating ? "Awaiting Assessment" : `${readiness.confidence || "High"} Confidence Analysis`}
              </span>
            </div>

            <div className="space-y-1">
              <h2 className="text-xl md:text-2xl font-black text-white tracking-tight">
                {targetRole ? `Career Readiness for ${targetRole}` : "Career Readiness Overview"}
              </h2>
              <p className="text-xs md:text-sm text-slate-300 leading-relaxed">
                {targetRole ? (
                  <>
                    Targeting <strong className="text-white font-bold">{targetRole}</strong> ({careerGoal}). Multidimensional readiness benchmarked across live employer requirements.
                  </>
                ) : (
                  "Complete your target role and skill assessments to calibrate verified multidimensional readiness."
                )}
              </p>
            </div>
          </div>

          {/* Right Hero Gauge & Status Box */}
          <div className="flex items-center gap-4 bg-slate-900/90 border border-slate-800/90 p-4 rounded-2xl self-start lg:self-auto shrink-0 shadow-lg">
            <CircularProgress
              value={readinessScore}
              size={92}
              strokeWidth={8}
              isCalibrating={isCalibrating}
            />
            <div className="space-y-1 text-left min-w-[130px]">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Overall Index
              </span>
              <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                {isCalibrating ? (
                  <span className="text-amber-400 flex items-center gap-1">
                    <FiAlertTriangle className="text-xs shrink-0" /> Calibrating
                  </span>
                ) : readinessScore >= 70 ? (
                  <span className="text-emerald-400 flex items-center gap-1">
                    <FiCheckCircle className="text-xs shrink-0" /> Market Ready
                  </span>
                ) : (
                  <span className="text-indigo-300 flex items-center gap-1">
                    <FiCompass className="text-xs shrink-0" /> Developing
                  </span>
                )}
              </div>
              <p className="text-[10px] text-slate-400 leading-tight line-clamp-2">
                {readiness.reason || (isCalibrating ? "Complete initial skill drills" : "5 dimensions evaluated")}
              </p>
            </div>
          </div>
        </div>

        {/* Bottom bar: 5 Distinct Dimension Sub-Metrics */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              Readiness Breakdown (5 Core Dimensions)
            </span>
            <span className="text-[10px] text-slate-400">Click dimension to practice</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {dimensions.map((dim) => {
              const Icon = dim.icon;
              const hasScore = typeof dim.score === "number" && !isNaN(dim.score);

              return (
                <button
                  key={dim.id}
                  onClick={() => navigate(dim.route)}
                  className="p-3.5 rounded-xl bg-slate-900/60 hover:bg-slate-800/80 border border-slate-800/80 hover:border-indigo-500/50 text-left transition-all group cursor-pointer space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-slate-300 text-xs font-semibold">
                      <Icon className="text-indigo-400 group-hover:text-indigo-300 text-sm shrink-0" />
                      <span className="truncate">{dim.label}</span>
                    </div>
                    <FiArrowRight className="text-slate-600 group-hover:text-indigo-400 text-xs transition-colors shrink-0" />
                  </div>

                  <div className="flex items-baseline justify-between">
                    <span className="text-base font-black text-white">
                      {hasScore ? `${dim.score}%` : "Not Assessed"}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {hasScore ? "Verified" : "Pending"}
                    </span>
                  </div>

                  {/* Progress bar */}
                  <div className="w-full bg-slate-800/90 h-1.5 rounded-full overflow-hidden">
                    {hasScore ? (
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${dim.color} transition-all duration-500`}
                        style={{ width: `${Math.max(5, Math.min(100, dim.score))}%` }}
                      />
                    ) : (
                      <div className="h-full rounded-full bg-slate-700/60 w-1/4" />
                    )}
                  </div>

                  <span className="text-[9px] text-slate-400 block truncate">
                    {dim.helper}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

export default CareerReadinessHero;
