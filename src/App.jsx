import React, { useEffect, useMemo, useState } from "react";
import { store, useStore, useMe, useList, DEMO } from "./lib/store";
import { Icon, Toaster, Burst } from "./ui";
import { markActive, refreshPushSub } from "./lib/love";
import Onboarding from "./screens/Onboarding";
import Home from "./screens/Home";
import Chat from "./screens/Chat";
import Play from "./screens/Play";
import Nursery from "./screens/Nursery";
import Us from "./screens/Us";
import { installDemo } from "./lib/demo";

const TABS = [
  { k: "home", l: "Home", i: "home" },
  { k: "chat", l: "Chat", i: "chat" },
  { k: "play", l: "Play", i: "play" },
  { k: "baby", l: "Baby", i: "baby" },
  { k: "us", l: "Us", i: "heart" },
];

export const nav = { go: () => {} };

export default function App() {
  const s = useStore();
  const { me, my, partner, session } = useMe();
  const [tab, setTab] = useState(() => (location.hash.slice(1).split("/")[0] || "home"));
  const [overlay, setOverlay] = useState(null);

  nav.go = (t, extra) => { setTab(t); history.replaceState(null, "", "#" + t); if (extra) setOverlay(extra); };

  useEffect(() => { if (DEMO) installDemo(); }, []);
  useEffect(() => {
    if (!session) return;
    store.startPolling();
    markActive();
    refreshPushSub();
    const f = () => { if (document.visibilityState === "visible") markActive(); };
    document.addEventListener("visibilitychange", f);
    return () => document.removeEventListener("visibilitychange", f);
  }, [session?.uid]);
  useEffect(() => {
    const h = () => setTab(location.hash.slice(1).split("/")[0] || "home");
    window.addEventListener("hashchange", h);
    navigator.serviceWorker?.addEventListener?.("message", (e) => e.data?.url && (location.hash = e.data.url.split("#")[1] || "home"));
    return () => window.removeEventListener("hashchange", h);
  }, []);

  // Per-user customisation
  useEffect(() => {
    const r = document.documentElement;
    r.style.setProperty("--accent", my.color || "#F0506E");
    r.dataset.theme = !my.theme ? "dark" : my.theme === "auto" ? "system" : my.theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", getComputedStyle(r).getPropertyValue("--bg").trim() || "#FAF4EE");
  }, [my.color, my.theme]);

  // Unread chat badge
  const msgs = useList("messages");
  const unread = useMemo(() => {
    const lastRead = my.readAt || 0;
    return msgs.filter((m) => m.by !== me && m.ts > lastRead).length;
  }, [msgs, my.readAt, me]);
  const games = useList("games", (g) => g.status === "active" && g.turn === me);

  const paired = session && (session.users?.length >= 2) && partner;
  if (!session || !my.name) return <Shell><Onboarding /></Shell>;

  const idx = TABS.findIndex((t) => t.k === tab);
  const Screen = { home: Home, chat: Chat, play: Play, baby: Nursery, us: Us }[tab] || Home;
  return (
    <Shell>
      {!paired ? <Onboarding waiting /> : <Screen key={tab} overlay={overlay} clearOverlay={() => setOverlay(null)} />}
      {paired && (
        <nav className="tabbar">
          <i className="tab-pill" style={{ transform: `translateX(${idx * 100}%)` }} />
          {TABS.map((t) => (
            <button key={t.k} className={"tab" + (tab === t.k ? " on" : "")} onClick={() => nav.go(t.k)} aria-label={t.l}>
              <Icon name={t.i} size={24} stroke={tab === t.k ? 2.1 : 1.8} fill={tab === t.k ? "color-mix(in srgb, currentColor 18%, transparent)" : "none"} />
              {t.l}
              {t.k === "chat" && unread > 0 && <span className="badge">{unread > 9 ? "9+" : unread}</span>}
              {t.k === "play" && games.length > 0 && <span className="badge">{games.length}</span>}
            </button>
          ))}
        </nav>
      )}
    </Shell>
  );
}

function Shell({ children }) {
  return (
    <div className="stage">
      <div className="phone">
        {children}
        <Toaster />
        <Burst />
      </div>
    </div>
  );
}
