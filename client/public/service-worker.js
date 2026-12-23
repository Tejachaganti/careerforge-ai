"use strict";

self.addEventListener("push", (event) => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch { payload = {}; }
  const path = typeof payload.path === "string" && payload.path.startsWith("/") && !payload.path.startsWith("//") && !payload.path.includes("\\")
    ? payload.path
    : "/";
  event.waitUntil((async () => {
    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const visible = clients.filter((client) => client.visibilityState === "visible");
    if (visible.length) {
      visible.forEach((client) => client.postMessage({ type: "CAREERFORGE_PUSH_UPDATED" }));
      return;
    }
    await self.registration.showNotification("CareerForge", {
      body: "Open CareerForge to review a career update.",
      icon: "/favicon.ico",
      badge: "/favicon.ico",
      tag: `careerforge-${String(payload.notificationId || "update").slice(0, 100)}`,
      data: { path },
    });
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const requestedPath = event.notification.data?.path;
  const path = typeof requestedPath === "string" && requestedPath.startsWith("/") && !requestedPath.startsWith("//") && !requestedPath.includes("\\")
    ? requestedPath
    : "/";
  const destination = new URL(path, self.location.origin).href;
  event.waitUntil((async () => {
    const clients = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of clients) {
      if (new URL(client.url).origin === self.location.origin) {
        await client.navigate(destination);
        return client.focus();
      }
    }
    return self.clients.openWindow(destination);
  })());
});
