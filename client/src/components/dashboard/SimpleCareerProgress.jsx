import { useNavigate } from "react-router-dom";

export function SimpleCareerProgress({ snapshot }) {
  const navigate = useNavigate();

  const readiness = snapshot?.readiness?.breakdown || {};
  const roleFitScore = snapshot?.roleFit?.score ?? null;

  const items = [
    {
      id: "skills",
      label: "Skills",
      score: roleFitScore ?? readiness.skillReadiness ?? null,
      color: "bg-indigo-600",
      route: "/skill-gap",
    },
    {
      id: "learning",
      label: "Learning",
      score: snapshot?.learning?.progress ?? null,
      color: "bg-blue-600",
      route: "/learning",
    },
    {
      id: "coding",
      label: "Coding",
      score: readiness.coding ?? null,
      color: "bg-purple-600",
      route: "/coding",
    },
    {
      id: "interview",
      label: "Interview",
      score: snapshot?.interview?.averageScore ?? snapshot?.interview?.recentScore ?? readiness.interview ?? null,
      color: "bg-emerald-600",
      route: "/interview-prep",
    },
  ];

  return (
    <div className="max-w-2xl mx-auto w-full rounded-2xl bg-white/90 border border-slate-200/80 p-5 shadow-xs backdrop-blur-xs space-y-3 transition-all hover:border-slate-300">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
          Career Progress
        </span>
        <button
          onClick={() => navigate("/analytics")}
          className="text-[10px] font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
        >
          View detailed breakdown →
        </button>
      </div>

      <div className="space-y-2.5 pt-1">
        {items.map((item) => {
          const hasScore = typeof item.score === "number" && !isNaN(item.score);
          const percent = hasScore ? Math.max(0, Math.min(100, item.score)) : 0;

          return (
            <button
              key={item.id}
              onClick={() => navigate(item.route)}
              className="w-full flex items-center justify-between group text-left cursor-pointer py-0.5"
            >
              {/* Label */}
              <span className="w-20 text-xs font-semibold text-slate-700 group-hover:text-indigo-600 transition-colors shrink-0">
                {item.label}
              </span>

              {/* Thin Line Progress Bar */}
              <div className="flex-1 h-1.5 rounded-full bg-slate-100 overflow-hidden mx-3">
                {hasScore ? (
                  <div
                    className={`h-full rounded-full ${item.color} transition-all duration-500`}
                    style={{ width: `${percent}%` }}
                  />
                ) : (
                  <div className="h-full rounded-full bg-slate-200 w-1/5 opacity-50" />
                )}
              </div>

              {/* Value */}
              <span className="w-14 text-right text-xs font-bold text-slate-900 group-hover:text-indigo-600 transition-colors shrink-0">
                {hasScore ? `${percent}%` : "Pending"}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default SimpleCareerProgress;

