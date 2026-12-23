import api, { getApiError } from "./api";

const supportsBrowserPush = () => typeof window !== "undefined" && window.isSecureContext && "serviceWorker" in navigator &&
  "PushManager" in window && "Notification" in window;

function decodeBase64Url(value) {
  const padded = `${value}${"=".repeat((4 - value.length % 4) % 4)}`;
  const raw = atob(padded.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
}

async function getBrowserPushStatus() {
  if (!supportsBrowserPush()) return { supported: false, configured: false, permission: "unsupported", subscribed: false };
  let configured = false;
  try { configured = Boolean((await api.get("/notifications/push/config")).data?.enabled); } catch { /* Push can be unavailable until VAPID is configured. */ }
  const registration = await navigator.serviceWorker.getRegistration("/");
  const subscription = await registration?.pushManager.getSubscription();
  return { supported: true, configured, permission: Notification.permission, subscribed: Boolean(subscription) };
}

const updateChannel = typeof BroadcastChannel !== "undefined"
  ? new BroadcastChannel("careerforge-notifications")
  : null;
if (updateChannel) updateChannel.onmessage = () => window.dispatchEvent(new Event("careerforge:notifications-updated"));
updateChannel?.unref?.();
const announceUpdate = () => {
  window.dispatchEvent(new Event("careerforge:notifications-updated"));
  updateChannel?.postMessage({ updatedAt: Date.now() });
};

if (typeof navigator !== "undefined" && navigator.serviceWorker) {
  navigator.serviceWorker.addEventListener("message", (event) => {
    if (event.data?.type === "CAREERFORGE_PUSH_UPDATED") announceUpdate();
  });
}

export const notificationService = {
  async getBrowserPushStatus() {
    return getBrowserPushStatus();
  },

  async enableBrowserPush() {
    if (!supportsBrowserPush()) throw new Error("This browser or device does not support Web Push notifications.");
    const permission = await Notification.requestPermission();
    if (permission !== "granted") throw new Error(permission === "denied" ? "Notifications are blocked in browser settings." : "Notification permission was not granted.");
    const { data } = await api.get("/notifications/push/config");
    if (!data?.enabled || !data.publicKey) throw new Error("Browser push is not configured on this server.");
    let registration;
    let readyRegistration;
    try {
      const scope = new URL("/", window.location.origin).href;
      registration = await navigator.serviceWorker.register("/service-worker.js", { scope });
      readyRegistration = await navigator.serviceWorker.ready;
    } catch (error) {
      throw new Error(`CareerForge could not activate browser notifications. ${error.message || "Reload the page and try again."}`, { cause: error });
    }
    if (readyRegistration.scope !== registration.scope || registration.scope !== new URL("/", window.location.origin).href ||
        !readyRegistration.active || readyRegistration.active.state !== "activated") {
      throw new Error("CareerForge's notification service worker is not active yet. Reload the page and try again.");
    }

    const existing = await readyRegistration.pushManager.getSubscription();
    const subscription = existing || await readyRegistration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: decodeBase64Url(data.publicKey),
    });
    await api.post("/notifications/push-subscriptions", { subscription: subscription.toJSON() });
    announceUpdate();
    return { enabled: true };
  },

  async disableBrowserPush() {
    if (!supportsBrowserPush()) return { enabled: false };
    const registration = await navigator.serviceWorker.getRegistration("/");
    const subscription = await registration?.pushManager.getSubscription();
    if (subscription) {
      try { await api.delete("/notifications/push-subscriptions", { data: { endpoint: subscription.endpoint }, timeout: 1500 }); }
      finally { await subscription.unsubscribe(); }
    }
    announceUpdate();
    return { enabled: false };
  },

  async unregisterBrowserPush() {
    return this.disableBrowserPush();
  },

  async clearLocalBrowserPush() {
    if (!supportsBrowserPush()) return;
    const registration = await navigator.serviceWorker.getRegistration("/");
    const subscription = await registration?.pushManager.getSubscription();
    if (subscription) await subscription.unsubscribe();
  },

  async listNotifications({ status, unreadOnly, category, limit, page } = {}) {
    try {
      const { data } = await api.get("/notifications", {
        params: { status, unreadOnly, category, limit, page },
      });
      return data;
    } catch (err) {
      console.warn("Could not load notifications:", getApiError(err));
      return { notifications: [], total: 0, page: 1, limit: 20, hasMore: false };
    }
  },

  async getUnreadCount() {
    try {
      const { data } = await api.get("/notifications/unread-count");
      return Number(data?.count) || 0;
    } catch {
      return 0;
    }
  },

  async markAsRead(notificationId) {
    const { data } = await api.patch(`/notifications/${notificationId}/read`);
    announceUpdate();
    return data;
  },

  async markAllAsRead() {
    const { data } = await api.post("/notifications/mark-all-read");
    announceUpdate();
    return data;
  },

  async deleteNotification(notificationId) {
    await api.delete(`/notifications/${notificationId}`);
    announceUpdate();
    return true;
  },

  async createNotification(payload) {
    const { data } = await api.post("/notifications", payload);
    announceUpdate();
    return data;
  },
};

export default notificationService;
