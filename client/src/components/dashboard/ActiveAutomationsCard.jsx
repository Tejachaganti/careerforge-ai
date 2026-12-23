import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  FiClock,
  FiRepeat,
  FiArrowRight,
  FiPlus,
  FiCalendar,
  FiRefreshCw,
} from "react-icons/fi";
import { Card, Badge, Button } from "../ui/DesignSystem";
import notificationService from "../../services/notification.service";

export function ActiveAutomationsCard() {
  const navigate = useNavigate();
  const [automations, setAutomations] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchAutomations = useCallback(async () => {
    try {
      const data = await notificationService.listNotifications({ limit: 4 });
      setAutomations(data.notifications || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    notificationService
      .listNotifications({ limit: 4 })
      .then((data) => {
        if (isMounted) {
          setAutomations(data.notifications || []);
          setLoading(false);
        }
      })
      .catch(() => {
        if (isMounted) {
          setLoading(false);
        }
      });

    const handleUpdate = () => fetchAutomations();
    window.addEventListener("careerforge:notifications-updated", handleUpdate);
    return () => {
      isMounted = false;
      window.removeEventListener("careerforge:notifications-updated", handleUpdate);
    };
  }, [fetchAutomations]);

  const formatSchedule = (item) => {
    if (item.recurring?.frequency) {
      return item.recurring.frequency.toLowerCase();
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
    <Card variant="default" className="p-5 space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600 text-xs font-bold">
            <FiClock />
          </span>
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800">
            Active Automations
          </h4>
        </div>
        <Badge tone="indigo" size="xs">
          {automations.length > 0 ? `${automations.length} Active` : "Automation"}
        </Badge>
      </div>

      {/* Body */}
      {loading ? (
        <div className="py-6 text-center text-slate-400 flex items-center justify-center gap-2 text-xs">
          <FiRefreshCw className="animate-spin text-sm text-indigo-500" />
          <span>Loading automations...</span>
        </div>
      ) : automations.length === 0 ? (
        <div className="py-5 text-center space-y-2">
          <FiCalendar className="text-2xl mx-auto text-slate-300" />
          <p className="text-xs font-semibold text-slate-600">No automations scheduled yet</p>
          <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
            Automate your job search checks or weekly skill digests with Phase 19.
          </p>
          <button
            type="button"
            onClick={() => navigate("/automations")}
            className="mt-1 inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-800 cursor-pointer"
          >
            <FiPlus /> Create an automation
          </button>
        </div>
      ) : (
        <div className="space-y-2 divide-y divide-slate-100">
          {automations.map((item) => {
            const isRecurring = Boolean(
              item.recurring?.isRecurring || (item.recurring?.frequency && item.recurring.frequency !== "NONE")
            );
            const freqText = item.recurring?.frequency || (isRecurring ? "Recurring" : "One-Time");

            return (
              <div key={item._id} className="pt-2 first:pt-0 space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h5 className="text-xs font-bold text-slate-800 truncate">{item.title}</h5>
                  {isRecurring ? (
                    <span className="inline-flex items-center gap-0.5 text-[9px] font-bold uppercase px-1.5 py-0.5 rounded bg-violet-50 text-violet-700 border border-violet-100 shrink-0">
                      <FiRepeat className="text-[8px]" /> {freqText}
                    </span>
                  ) : (
                    <span className="text-[9px] font-semibold text-slate-400 shrink-0">
                      {formatSchedule(item)}
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 line-clamp-1">{item.message}</p>
              </div>
            );
          })}
        </div>
      )}

      {/* Footer */}
      <Button
        variant="outline"
        size="sm"
        className="w-full justify-between mt-2"
        onClick={() => navigate("/automations")}
      >
        <span>Manage All Automations</span>
        <FiArrowRight />
      </Button>
    </Card>
  );
}

export default ActiveAutomationsCard;
