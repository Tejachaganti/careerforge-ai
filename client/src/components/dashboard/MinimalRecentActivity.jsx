import { useNavigate } from "react-router-dom";

function formatSimpleDate(timestamp) {
  if (!timestamp) return "Recent";
  try {
    const d = new Date(timestamp);
    const now = new Date();
    const diffMs = now - d;
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    if (diffDays === 0) return "Today";
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return `${diffDays} days ago`;
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  } catch {
    return "Recent";
  }
}

export function MinimalRecentActivity({ activities = [] }) {
  const navigate = useNavigate();
  const items = (Array.isArray(activities) ? activities : []).slice(0, 3);

  return (
    <div className="max-w-2xl mx-auto w-full rounded-2xl bg-white/90 border border-slate-200/80 p-5 shadow-xs backdrop-blur-xs space-y-2.5 transition-all hover:border-slate-300">
      <div className="flex items-center justify-between">
        <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
          Recent Activity
        </span>
        <button
          onClick={() => navigate("/command-center")}
          className="text-[10px] font-semibold text-indigo-600 hover:text-indigo-700 cursor-pointer"
        >
          View feed →
        </button>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-slate-400 italic py-1">
          No recent activity recorded yet. Start a skill drill or career search to build your log.
        </p>
      ) : (
        <div className="divide-y divide-slate-100 pt-0.5">
          {items.map((item, idx) => (
            <div
              key={item.id || item._id || idx}
              onClick={() => item.route && navigate(item.route)}
              className="flex items-center justify-between py-2 text-xs cursor-pointer group"
            >
              <span className="font-semibold text-slate-800 group-hover:text-indigo-600 transition-colors truncate pr-3">
                {item.title || item.action || "Career event"}
              </span>
              <span className="text-[11px] text-slate-400 shrink-0">
                {formatSimpleDate(item.timestamp || item.createdAt)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default MinimalRecentActivity;

