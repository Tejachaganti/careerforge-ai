import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  FiBell,
  FiCheck,
  FiTrash2,
  FiCalendar,
  FiBriefcase,
  FiAlertCircle,
  FiX,
  FiExternalLink,
  FiRepeat,
  FiClock,
  FiRefreshCw,
} from "react-icons/fi";
import notificationService from "../../services/notification.service";

export function NotificationDropdown() {
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [filter, setFilter] = useState("all");
  const [pushStatus, setPushStatus] = useState(null);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushError, setPushError] = useState("");
  const dropdownRef = useRef(null);

  const fetchUnreadCount = async () => {
    try {
      const count = await notificationService.getUnreadCount();
      setUnreadCount(count);
    } catch {
      // ignore
    }
  };

  const fetchNotifications = useCallback(async (filterOverride) => {
    const activeFilter = filterOverride ?? filter;
    setLoading(true);
    setError(null);
    try {
      const data = await notificationService.listNotifications({
        limit: 30,
        ...(activeFilter === "unread" ? { unreadOnly: true } : {}),
        ...(activeFilter !== "all" && activeFilter !== "unread" ? { category: activeFilter } : {}),
      });
      setNotifications(data.notifications || []);
    } catch (err) {
      console.error("Failed to load notifications:", err);
      setError("Unable to load notifications. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [filter]);

  const isOpenRef = useRef(isOpen);
  const fetchNotificationsRef = useRef(fetchNotifications);

  useEffect(() => {
    isOpenRef.current = isOpen;
    fetchNotificationsRef.current = fetchNotifications;
  }, [isOpen, fetchNotifications]);

  useEffect(() => {
    let active = true;
    const loadUnread = async () => {
      const count = await notificationService.getUnreadCount();
      if (active) setUnreadCount(count);
    };
    loadUnread();

    const handleUpdate = () => {
      loadUnread();
      if (isOpenRef.current) {
        fetchNotificationsRef.current();
      }
    };

    window.addEventListener("careerforge:notifications-updated", handleUpdate);
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        return;
      }
      loadUnread();
      if (isOpenRef.current) {
        fetchNotificationsRef.current();
      }
    }, 30000);

    return () => {
      active = false;
      window.removeEventListener("careerforge:notifications-updated", handleUpdate);
      clearInterval(interval);
    };
  }, []);

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  const toggleDropdown = () => {
    const nextState = !isOpen;
    setIsOpen(nextState);
    if (nextState) {
      fetchNotifications();
    }
  };

  const refreshPushStatus = useCallback(async () => {
    try {
      const status = await notificationService.getBrowserPushStatus();
      setPushStatus(status);
      if (status.permission === "denied" && status.subscribed) {
        await notificationService.disableBrowserPush();
        setPushStatus({ ...status, subscribed: false });
      }
    } catch {
      setPushStatus({ supported: false, configured: false, permission: "unsupported", subscribed: false });
    }
  }, []);

  const toggleBrowserPush = async () => {
    setPushBusy(true);
    setPushError("");
    try {
      if (pushStatus?.subscribed) await notificationService.disableBrowserPush();
      else await notificationService.enableBrowserPush();
      await refreshPushStatus();
    } catch (err) {
      setPushError(err.response?.data?.message || err.message || "Unable to update browser notifications.");
      await refreshPushStatus();
    } finally {
      setPushBusy(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    let active = true;
    notificationService.getBrowserPushStatus().then(async (status) => {
      if (status.permission === "denied" && status.subscribed) {
        await notificationService.disableBrowserPush();
        status = { ...status, subscribed: false };
      }
      if (active) setPushStatus(status);
    }).catch(() => {
      if (active) setPushStatus({ supported: false, configured: false, permission: "unsupported", subscribed: false });
    });
    return () => { active = false; };
  }, [isOpen]);

  const handleMarkAsRead = async (id, e) => {
    e?.stopPropagation();
    await notificationService.markAsRead(id);
    setNotifications((prev) =>
      prev.map((n) => (n._id === id ? { ...n, status: "read", readAt: new Date() } : n))
    );
    fetchUnreadCount();
  };

  const handleMarkAllRead = async () => {
    await notificationService.markAllAsRead();
    setNotifications((prev) =>
      prev.map((n) => ({ ...n, status: "read", readAt: new Date() }))
    );
    setUnreadCount(0);
  };

  const handleDelete = async (id, e) => {
    e?.stopPropagation();
    await notificationService.deleteNotification(id);
    setNotifications((prev) => prev.filter((n) => n._id !== id));
    fetchUnreadCount();
  };

  const handleNotificationClick = async (item) => {
    if (item.status !== "read") {
      await handleMarkAsRead(item._id);
    }
    if (item.metadata?.route || item.metadata?.path) {
      setIsOpen(false);
      navigate(item.metadata.route || item.metadata.path);
    }
  };

  const getIcon = (type) => {
    switch (type) {
      case "career_alert":
        return <FiBriefcase className="text-amber-500 shrink-0" />;
      case "workflow_digest":
        return <FiCalendar className="text-indigo-500 shrink-0" />;
      case "system":
        return <FiAlertCircle className="text-rose-500 shrink-0" />;
      default:
        return <FiBell className="text-blue-500 shrink-0" />;
    }
  };

  const formatSchedule = (item) => {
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
    return null;
  };

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Button */}
      <button
        type="button"
        onClick={toggleDropdown}
        className="cf-notifications-button relative flex items-center justify-center h-9 w-9 rounded-xl text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors cursor-pointer"
        aria-label="Notifications"
        title="Notifications & Reminders"
      >
        <FiBell className="text-lg" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-indigo-600 px-1 text-[10px] font-black text-white shadow-sm ring-2 ring-white animate-pulse">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Card */}
      {isOpen && (
        <div className="cf-notifications-menu absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl border border-slate-200/90 bg-white shadow-2xl z-50 overflow-hidden text-xs animate-in fade-in slide-in-from-top-2 duration-150">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50/70">
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-slate-900 text-sm">Notifications</span>
              {unreadCount > 0 && (
                <span className="bg-indigo-100 text-indigo-700 font-bold px-2 py-0.5 rounded-full text-[10px]">
                  {unreadCount} unread
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="text-[11px] font-bold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <FiCheck className="text-xs" /> Mark all read
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-md"
                aria-label="Close"
              >
                <FiX className="text-sm" />
              </button>
            </div>
          </div>

          <div className="flex gap-1 overflow-x-auto border-b border-slate-100 px-3 py-2" aria-label="Filter notifications">
            {[["all", "All"], ["unread", "Unread"], ["jobs", "Jobs"], ["career", "Career"], ["tasks", "Tasks"], ["applications", "Applications"], ["learning", "Learning"], ["system", "System"]].map(([value, label]) => (
              <button key={value} type="button" onClick={() => { setFilter(value); fetchNotifications(value); }} aria-pressed={filter === value}
                className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold ${filter === value ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>
                {label}
              </button>
            ))}
          </div>

          <div className="border-b border-slate-100 px-3 py-2.5">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-bold text-slate-800">Browser notifications</p>
                <p className="mt-0.5 text-[10px] leading-relaxed text-slate-500">
                  {pushStatus?.subscribed ? "Enabled on this device" : "Optional alerts when CareerForge is closed"}
                </p>
              </div>
              <button type="button" onClick={toggleBrowserPush} disabled={pushBusy || !pushStatus?.supported || !pushStatus?.configured || pushStatus?.permission === "denied"}
                className="shrink-0 rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1.5 text-[10px] font-bold text-indigo-700 disabled:cursor-not-allowed disabled:opacity-50">
                {pushBusy ? "Updating…" : pushStatus?.subscribed ? "Disable" : pushStatus?.permission === "denied" ? "Blocked" : "Enable"}
              </button>
            </div>
            <p className="mt-1.5 text-[9px] leading-relaxed text-slate-400">Delivery depends on browser and OS support, permission, network access, and push service availability.</p>
            {pushStatus && !pushStatus.configured && <p className="mt-1 text-[10px] text-amber-700">Push is not configured on this server.</p>}
            {pushStatus && !pushStatus.supported && <p className="mt-1 text-[10px] text-slate-500">This browser, device, or connection does not support Web Push.</p>}
            {pushStatus?.permission === "denied" && <p className="mt-1 text-[10px] text-amber-700">Allow notifications in your browser settings to enable push again.</p>}
            {pushError && <p role="alert" className="mt-1 text-[10px] text-rose-600">{pushError}</p>}
          </div>

          {/* List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
            {loading ? (
              <div className="p-6 text-center text-slate-400 flex items-center justify-center gap-2">
                <FiRefreshCw className="animate-spin text-sm text-indigo-500" />
                <span>Loading notifications...</span>
              </div>
            ) : error ? (
              <div className="p-6 text-center">
                <FiAlertCircle className="text-2xl mx-auto mb-1.5 text-rose-500" />
                <p className="text-xs text-rose-600 font-medium">{error}</p>
                <button
                  type="button"
                  onClick={fetchNotifications}
                  className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-800 underline cursor-pointer"
                >
                  <FiRefreshCw className="text-[11px]" /> Retry
                </button>
              </div>
            ) : notifications.length === 0 ? (
              <div className="p-8 text-center text-slate-400">
                <FiBell className="text-2xl mx-auto mb-2 text-slate-300" />
                <p className="font-semibold text-slate-600">No notifications yet</p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Ask the AI assistant to set a reminder or alert.
                </p>
              </div>
            ) : (
              notifications.map((item) => {
                const isUnread = item.status !== "read" && !item.readAt;
                const scheduleStr = formatSchedule(item);
                const isRecurring = Boolean(item.recurring?.isRecurring || item.recurring?.frequency);
                return (
                  <div
                    key={item._id}
                    onClick={() => handleNotificationClick(item)}
                    className={`flex items-start justify-between gap-3 p-3.5 transition-colors cursor-pointer ${
                      isUnread ? "bg-indigo-50/40 hover:bg-indigo-50/70" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="mt-0.5">{getIcon(item.type)}</div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <p className="font-bold text-slate-900 truncate">{item.title}</p>
                          <span className="rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide bg-slate-100 text-slate-600">{item.category || (item.type === "career_alert" ? "career" : item.type === "system" ? "system" : "tasks")}</span>
                          {item.priority === "high" && <span className="rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide bg-rose-50 text-rose-700">Priority</span>}
                          {isUnread && (
                            <span className="h-1.5 w-1.5 rounded-full bg-indigo-600 shrink-0" />
                          )}
                          {isRecurring && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-violet-50 text-violet-700 border border-violet-200">
                              <FiRepeat className="text-[8px]" /> {item.recurring.frequency || "Recurring"}
                            </span>
                          )}
                        </div>
                        <p className="text-slate-600 text-[11px] leading-relaxed mt-0.5 line-clamp-2">
                          {item.message}
                        </p>
                        <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-1.5 flex-wrap">
                          {scheduleStr && (
                            <span className="inline-flex items-center gap-0.5 text-amber-600 font-medium bg-amber-50 px-1.5 py-0.5 rounded border border-amber-100">
                              <FiClock className="text-[9px]" /> {scheduleStr}
                            </span>
                          )}
                          <span>
                            {item.createdAt
                              ? new Date(item.createdAt).toLocaleDateString(undefined, {
                                  month: "short",
                                  day: "numeric",
                                  hour: "2-digit",
                                  minute: "2-digit",
                                })
                              : "Just now"}
                          </span>
                          {item.metadata?.route && (
                            <span className="flex items-center gap-0.5 text-indigo-600 font-semibold">
                              Open <FiExternalLink className="text-[9px]" />
                            </span>
                          )}
                          {item.metadata?.url && (
                            <a href={item.metadata.url} target="_blank" rel="noreferrer" onClick={(event) => event.stopPropagation()} className="font-semibold text-emerald-700 hover:underline">
                              View job
                            </a>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0 ml-2">
                      {isUnread && (
                        <button
                          type="button"
                          onClick={(e) => handleMarkAsRead(item._id, e)}
                          title="Mark as read"
                          className="p-1 text-slate-400 hover:text-indigo-600 rounded transition-colors"
                        >
                          <FiCheck className="text-xs" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => handleDelete(item._id, e)}
                        title="Dismiss"
                        className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors"
                      >
                        <FiTrash2 className="text-xs" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer: Link to Automations */}
          <div className="p-2 border-t border-slate-100 bg-slate-50/80">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                navigate("/automations");
              }}
              className="w-full py-1.5 px-3 rounded-lg text-xs font-semibold text-indigo-600 hover:text-indigo-700 hover:bg-indigo-50 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <span>Manage Automations & Scheduled Tasks</span>
              <FiExternalLink className="text-[11px]" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default NotificationDropdown;
