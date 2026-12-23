import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  delete: vi.fn(),
}));

vi.mock("../services/api", () => ({
  default: api,
  getApiError: (error) => error.message,
}));

import notificationService from "../services/notification.service";

describe("browser push permission and subscription lifecycle", () => {
  let subscription;
  let registration;
  let serviceWorker;
  let requestPermission;

  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(window, "isSecureContext", { configurable: true, value: true });
    Object.defineProperty(window, "PushManager", { configurable: true, value: function PushManager() {} });
    requestPermission = vi.fn().mockResolvedValue("granted");
    Object.defineProperty(globalThis, "Notification", {
      configurable: true,
      value: { permission: "default", requestPermission },
    });
    subscription = {
      endpoint: "https://fcm.googleapis.com/fcm/send/test-device",
      toJSON: () => ({ endpoint: "https://fcm.googleapis.com/fcm/send/test-device", keys: { p256dh: "p", auth: "a" } }),
      unsubscribe: vi.fn().mockResolvedValue(true),
    };
    registration = {
      scope: `${window.location.origin}/`,
      active: { state: "activated" },
      pushManager: {
        getSubscription: vi.fn().mockResolvedValue(null),
        subscribe: vi.fn().mockResolvedValue(subscription),
      },
    };
    serviceWorker = {
      register: vi.fn().mockResolvedValue(registration),
      ready: Promise.resolve(registration),
      getRegistration: vi.fn().mockResolvedValue(registration),
      addEventListener: vi.fn(),
    };
    Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: serviceWorker });
    api.get.mockResolvedValue({ data: { enabled: true, publicKey: "AQID" } });
    api.post.mockResolvedValue({ data: { enabled: true } });
    api.delete.mockResolvedValue({ data: { removed: true } });
  });

  it("waits for the root-scope service worker to activate before registering the granted subscription", async () => {
    await notificationService.enableBrowserPush();
    expect(requestPermission).toHaveBeenCalledTimes(1);
    expect(serviceWorker.register).toHaveBeenCalledWith("/service-worker.js", { scope: `${window.location.origin}/` });
    expect(registration.pushManager.subscribe).toHaveBeenCalledWith(expect.objectContaining({ userVisibleOnly: true }));
    expect(api.post).toHaveBeenCalledWith("/notifications/push-subscriptions", { subscription: subscription.toJSON() });
  });

  it("does not subscribe or report success unless the ready registration has an active worker", async () => {
    serviceWorker.ready = Promise.resolve({ ...registration, active: null });
    await expect(notificationService.enableBrowserPush()).rejects.toThrow(/service worker is not active/i);
    expect(registration.pushManager.subscribe).not.toHaveBeenCalled();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("waits for activation when register resolves before the worker is ready", async () => {
    let activate;
    serviceWorker.ready = new Promise((resolve) => { activate = resolve; });
    const enabling = notificationService.enableBrowserPush();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(serviceWorker.register).toHaveBeenCalled();
    expect(registration.pushManager.subscribe).not.toHaveBeenCalled();
    activate(registration);
    await enabling;
    expect(registration.pushManager.subscribe).toHaveBeenCalledTimes(1);
  });

  it("reuses an existing subscription after reload instead of creating a duplicate", async () => {
    registration.pushManager.getSubscription.mockResolvedValueOnce(subscription);
    await notificationService.enableBrowserPush();
    expect(registration.pushManager.subscribe).not.toHaveBeenCalled();
    expect(api.post).toHaveBeenCalledTimes(1);
  });

  it("does not register when the user denies permission and removes the current device on disable", async () => {
    requestPermission.mockResolvedValueOnce("denied");
    await expect(notificationService.enableBrowserPush()).rejects.toThrow(/blocked/i);
    expect(api.get).not.toHaveBeenCalled();
    expect(api.post).not.toHaveBeenCalled();

    requestPermission.mockResolvedValueOnce("granted");
    registration.pushManager.getSubscription.mockResolvedValueOnce(subscription);
    await notificationService.disableBrowserPush();
    expect(api.delete).toHaveBeenCalledWith("/notifications/push-subscriptions", {
      data: { endpoint: subscription.endpoint },
      timeout: 1500,
    });
    expect(subscription.unsubscribe).toHaveBeenCalledTimes(1);
  });
});
