import { useNavigate } from "react-router-dom";
import { FiCheckCircle, FiClock, FiRepeat, FiCalendar, FiArrowRight } from "react-icons/fi";

export default function AutomationConfirmationCard({ notification, notifications }) {
  const navigate = useNavigate();

  // Accept single notification object or array of notifications
  const items = Array.isArray(notifications) && notifications.length > 0
    ? notifications
    : notification
    ? [notification]
    : [];

  if (items.length === 0) return null;

  const formatSchedule = (item) => {
    if (item.recurring?.frequency) {
      return `Every ${item.recurring.frequency.toLowerCase()}`;
    }
    if (item.scheduledFor) {
      const d = new Date(item.scheduledFor);
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString(undefined, {
          weekday: "short",
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        });
      }
    }
    return "Scheduled";
  };

  return (
    <div className="mt-3.5 space-y-2.5">
      {items.map((item, idx) => {
        const isRecurring = Boolean(
          item.recurring?.isRecurring || (item.recurring?.frequency && item.recurring.frequency !== "NONE")
        );
        const freqText = item.recurring?.frequency || (isRecurring ? "Recurring" : "One-Time");
        const scheduleText = formatSchedule(item);

        return (
          <div
            key={item._id || idx}
            className="rounded-2xl border border-emerald-200/90 bg-emerald-50/40 p-4 shadow-xs space-y-3"
          >
            {/* Success Banner */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="h-6 w-6 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center text-sm font-bold">
                  <FiCheckCircle />
                </div>
                <div>
                  <span className="text-xs font-black text-emerald-900">
                    Automation Created &amp; Scheduled
                  </span>
                  <p className="text-[10px] text-emerald-700">Phase 19 Notification Engine</p>
                </div>
              </div>

              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white text-emerald-800 border border-emerald-200 shadow-2xs">
                {item.status || "Active"}
              </span>
            </div>

            {/* Task Details Card */}
            <div className="bg-white rounded-xl p-3 border border-emerald-100 space-y-2 text-xs">
              <div>
                <h5 className="font-extrabold text-slate-900 text-xs">{item.title || "Career Reminder"}</h5>
                {item.message && (
                  <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                    {item.message}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-3 text-[11px] text-slate-500 pt-1 border-t border-slate-100 flex-wrap">
                <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
                  {isRecurring ? <FiRepeat className="text-violet-600 text-xs" /> : <FiClock className="text-slate-500 text-xs" />}
                  <span>{freqText}</span>
                </span>

                <span className="inline-flex items-center gap-1 text-slate-600">
                  <FiCalendar className="text-slate-400 text-xs" />
                  <span>{scheduleText}</span>
                </span>

                <span className="text-[10px] font-bold text-slate-400 uppercase">
                  {item.channel || "in_app"}
                </span>
              </div>
            </div>

            {/* Action link */}
            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-emerald-800 font-medium">
                Task saved and registered in database.
              </span>
              <button
                type="button"
                onClick={() => navigate("/automations")}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-900 bg-white hover:bg-emerald-100/60 px-3 py-1.5 rounded-xl border border-emerald-200 transition-colors shadow-2xs cursor-pointer"
              >
                <span>View Automations</span>
                <FiArrowRight className="text-xs" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

