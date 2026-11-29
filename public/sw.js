// Lovebirds service worker: push notifications + offline shell
const CACHE = "lovebirds-v3";
self.addEventListener("install", (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.addAll(["./", "./index.html"]).catch(() => {}))); });
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  if (e.request.mode === "navigate") e.respondWith(fetch(e.request).catch(() => caches.match("./index.html")));
});
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data.json(); } catch { d = { title: "Lovebirds", body: e.data && e.data.text() }; }
  e.waitUntil((async () => {
    await self.registration.showNotification(d.title || "Lovebirds 🐦", {
      body: d.body || "", icon: "./icon-192.png", badge: "./badge.png", tag: d.tag || undefined, renotify: !!d.tag,
      data: { url: d.url || "/" }, vibrate: d.vibrate || [120, 60, 120], requireInteraction: !!d.sticky, silent: false, timestamp: Date.now(),
    });
    try { const n = await self.registration.getNotifications(); if (self.navigator.setAppBadge) self.navigator.setAppBadge(n.length); } catch {}
  })());
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const raw = (e.notification.data && e.notification.data.url) || "/";
  const url = new URL(raw.replace(/^\//, ""), self.registration.scope).href;
  e.waitUntil((async () => {
    try { self.navigator.clearAppBadge && self.navigator.clearAppBadge(); } catch {}
    const all = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const c of all) { if ("focus" in c) { c.postMessage({ url }); return c.focus(); } }
    return self.clients.openWindow(url);
  })());
});
