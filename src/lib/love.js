import { store, useList, useMe, todayKey, DEMO } from "./store";
import { toast } from "../ui";

// ---------- Coins (shared couple wallet; ids make rewards once-only) ----------
export function useCoins() {
  const list = useList("coins");
  const total = list.reduce((a, c) => a + (c.amt || 0), 0);
  return { total, list };
}
export async function earn(id, amt, why, quiet) {
  const ex = store.docs.coins?.[id];
  if (ex) return false;
  await store.put("coins", id, { amt, why, ts: Date.now() });
  if (!quiet && amt > 0) toast(`+${amt} coins · ${why}`, "🪙");
  return true;
}
export async function spend(amt, why) {
  await store.put("coins", "spend_" + Date.now() + Math.random().toString(36).slice(2, 6), { amt: -amt, why, ts: Date.now() });
}
export function countToday(prefix) {
  const t = todayKey();
  return Object.keys(store.docs.coins || {}).filter((k) => k.startsWith(prefix) && k.includes(t)).length;
}

// ---------- Activity & streak ----------
export async function markActive() {
  const me = store.session?.uid;
  if (!me) return;
  const id = `${todayKey()}_${me}`;
  if (store.docs.act?.[id]) return;
  await store.put("act", id, { day: todayKey(), ts: Date.now() });
  const partner = store.session.users?.find((u) => u !== me);
  if (partner && store.docs.act?.[`${todayKey()}_${partner}`]) {
    const s = computeStreak(store.docs.act, store.session.users);
    earn(`streak_${todayKey()}`, 10 + Math.min(s, 10) * 2, `${s}-day streak 🔥`);
  }
}
export function computeStreak(act = {}, users = []) {
  if (users.length < 2) return 0;
  const both = (k) => users.every((u) => act[`${k}_${u}`]);
  let d = new Date();
  let n = 0;
  if (!both(todayKey(d))) d.setDate(d.getDate() - 1);
  while (both(todayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
export function useStreak() {
  const act = store.docs.act || {};
  useList("act");
  return computeStreak(act, store.session?.users || []);
}

// ---------- Names for notifications ----------
// What the *partner* calls *me* — used so his phone says "your baby just posted" in his words.
export function myNameForPartner() {
  const me = store.session?.uid;
  const partner = store.session?.users?.find((u) => u !== me);
  const pp = store.docs.profiles?.[partner];
  const mp = store.docs.profiles?.[me];
  return pp?.calls || mp?.name || "Your love";
}
export function usePartnerName() {
  const { my, partner } = useMe();
  return my.calls || partner?.name || "your love";
}
export const N = (title, body, url = "/") => ({ title, body, url, tag: url });

// ---------- Push ----------
function b64ToU8(b64) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const isStandalone = () => window.matchMedia?.("(display-mode: standalone)").matches || navigator.standalone === true;
export function pushState() {
  if (DEMO) return "demo";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return isIOS() && !isStandalone() ? "needs-install" : "unsupported";
  return Notification.permission; // default | granted | denied
}
export async function enablePush() {
  if (DEMO) { toast("Notifications work in the real app 💌", "🔔"); return true; }
  const perm = await Notification.requestPermission();
  if (perm !== "granted") { toast("Notifications are off. You can turn them on in Settings.", "🔕"); return false; }
  const reg = await navigator.serviceWorker.ready;
  const key = import.meta.env.VITE_VAPID_PUBLIC;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToU8(key) });
  await store.subscribePush(sub.toJSON());
  toast("Notifications on! You'll never miss them 💞", "🔔");
  return true;
}
export async function refreshPushSub() {
  if (DEMO || pushState() !== "granted") return;
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) await store.subscribePush(sub.toJSON());
    else await enablePush();
  } catch {}
}
