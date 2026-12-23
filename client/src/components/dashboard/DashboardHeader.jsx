import { FiRefreshCw, FiTarget, FiActivity, FiShield, FiCompass } from "react-icons/fi";
import { Badge, Button } from "../ui/DesignSystem";
import { useNavigate } from "react-router-dom";

export function DashboardHeader({
  firstName,
  targetRole,
  readinessScore,
  isCalibrating,
  profileHealth,
  refreshing,
  onRefresh,
}) {
  const navigate = useNavigate();

  // Determine time-of-day greeting
  const hour = new Date().getHours();
  let timeGreeting = "Good morning";
  if (hour >= 12 && hour < 17) {
    timeGreeting = "Good afternoon";
  } else if (hour >= 17) {
    timeGreeting = "Good evening";
  }

  const getReadinessTone = (score) => {
    if (score == null) return "slate";
    if (score >= 80) return "emerald";
    if (score >= 65) return "indigo";
    if (score >= 45) return "amber";
    return "rose";
  };

  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
      <div className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-black uppercase tracking-wider text-indigo-600 bg-indigo-50 border border-indigo-200/60 px-2.5 py-0.5 rounded-full flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            AI Career OS
          </span>
          {targetRole ? (
            <button
              onClick={() => navigate("/profile")}
              className="text-[10px] font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 px-2.5 py-0.5 rounded-full flex items-center gap-1 transition-colors cursor-pointer"
            >
              <FiTarget className="text-indigo-600" />
              <span>Target: {targetRole}</span>
            </button>
          ) : (
            <button
              onClick={() => navigate("/profile")}
              className="text-[10px] font-bold text-amber-700 bg-amber-50 hover:bg-amber-100 border border-amber-200 px-2.5 py-0.5 rounded-full flex items-center gap-1 transition-colors cursor-pointer"
            >
              <FiCompass className="text-amber-600" />
              <span>Configure Target Role</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <h1 className="text-2xl md:text-3xl font-black tracking-tight text-slate-900">
            {timeGreeting}, {firstName || "Professional"}
          </h1>
          <Badge tone={getReadinessTone(readinessScore)} size="sm">
            {isCalibrating ? "Readiness Calibrating" : `${readinessScore}% Career Readiness`}
          </Badge>
          {profileHealth?.status && (
            <span className="text-xs font-semibold text-slate-500 flex items-center gap-1">
              <FiShield className="text-slate-400" />
              <span>Profile Health: {profileHealth.status}</span>
            </span>
          )}
        </div>

        <p className="text-xs md:text-sm text-slate-500 max-w-2xl leading-relaxed">
          Your AI Career Command Center — real-time market intelligence, verified skill evidence, autonomous automations, and targeted next best actions.
        </p>
      </div>

      <div className="flex items-center gap-2.5 shrink-0 self-start md:self-auto">
        <Button
          variant="secondary"
          size="sm"
          onClick={onRefresh}
          disabled={refreshing}
          className="shadow-xs"
        >
          <FiRefreshCw className={`mr-1.5 text-xs ${refreshing ? "animate-spin text-indigo-600" : "text-slate-500"}`} />
          <span>{refreshing ? "Syncing..." : "Sync Live Data"}</span>
        </Button>

        <Button
          variant="primary"
          size="sm"
          onClick={() => navigate("/career-roadmap")}
          className="shadow-xs"
        >
          <FiActivity className="mr-1.5 text-xs" />
          <span>Roadmap</span>
        </Button>
      </div>
    </div>
  );
}

export default DashboardHeader;

