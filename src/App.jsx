import React, { useEffect, useMemo, useState } from "react";
import { store, useStore, useMe, useList, DEMO } from "./lib/store";
import { Icon, Toaster, Burst, ConfirmButton, toast } from "./ui";
import { endGame } from "./games/engine";
import { markActive, refreshPushSub } from "./lib/love";
import Onboarding from "./screens/Onboarding";
import Home from "./screens/Home";
import Chat from "./screens/Chat";
import Play from "./screens/Play";
import Nursery from "./screens/Nursery";
import Us from "./screens/Us";
import Life from "./screens/Life";
import { installDemo } from "./lib/demo";
import { DEFS } from "./games/games";

const TABS = [
  { k: "home", l: "Home", i: "home" },
  { k: "chat", l: "Chat", i: "chat" },
  { k: "life", l: "Life", i: "life" },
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
  const games = useList("games", (g) => (g.status === "active" && g.turn === me && Date.now() - (g.updatedAt || 0) < 24 * 3600e3) || (g.status === "invite" && g.invitedBy !== me && Date.now() - (g.invitedAt || 0) < 6 * 3600e3));

  const paired = session && (session.users?.length >= 2) && partner;
  if (!session || !my.name) return <Shell><Onboarding /></Shell>;

  const idx = TABS.findIndex((t) => t.k === tab);
  const Screen = { home: Home, life: Life, chat: Chat, play: Play, baby: Nursery, us: Us }[tab] || Home;
  const waiting = games.filter((g) => g.id !== store.openGame).sort((a, b) => b.updatedAt - a.updatedAt)[0];
  const simReq = Object.values(s.docs.sim?.world?.requests || {}).find((r) => r && r.status === "pending" && r.by !== me && Date.now() - r.ts < 24 * 3600e3);
  const banner = paired && (simReq && tab !== "life"
    ? <button className="turn-banner" onClick={() => nav.go("life")}><span style={{ fontSize: 26 }}>{simReq.emoji}</span><div><b>{partner?.name} is asking</b><span>{simReq.text}</span></div><span className="go">Answer</span></button>
    : waiting && <TurnBanner g={waiting} />);
  return (
    <Shell cls={banner ? "has-banner" : ""}>
      {banner}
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

function TurnBanner({ g }) {
  const def = DEFS[g.type] || {};
  const invite = g.status === "invite";
  return (
    <div className="turn-banner" role="button" tabIndex={0} onClick={() => nav.go("play", { game: g.id })}>
      <span style={{ fontSize: 26 }}>{def.e || "🎮"}</span>
      <div><b>{invite ? `Game invite: ${def.n}` : `Your turn: ${def.n}`}</b><span>{invite ? "Tap to join, they're waiting" : "They're waiting for your move"}</span></div>
      <span className="go">{invite ? "Join" : "Play"}</span>
      <ConfirmButton className="tb-end" label="✕" confirm={invite ? "Decline?" : "End game?"} onConfirm={() => { endGame(g); toast(invite ? "Invite declined" : "Game ended"); }} />
    </div>
  );
}

function Shell({ children, cls = "" }) {
  return (
    <div className="stage">
      <div className={"phone " + cls}>
        {children}
        <Toaster />
        <Burst />
      </div>
    </div>
  );
}
