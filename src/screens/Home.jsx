import React, { useEffect, useMemo, useRef, useState } from "react";
import { store, useMe, useList, useCol, todayKey, dayNumber, clockIn, hourIn, sundayKey, isSunday, timeAgo } from "../lib/store";
import { Icon, Avatar, Coin, Logo, Sheet, toast, burst, haptic } from "../ui";
import { useCoins, useStreak, earn, myNameForPartner, N, markActive, pushState, enablePush } from "../lib/love";
import { DAILY_QUESTIONS, STATUSES } from "../data/content";
import { useStories, StoryViewer, Composer } from "./Stories";
import { BabySVG, moodOf, statValue, STATS } from "../Baby";
import { nav } from "../App";
import Settings from "./Settings";
import { PushCard } from "./Onboarding";
import { BellButton } from "./Feed";

const SPICE = ["Sweet", "Deep", "Flirty", "Spicy 🌶️"];

export function presence(seenTs) {
  if (!seenTs) return { on: false, text: "Not active yet" };
  const d = Date.now() - seenTs;
  if (d < 150e3) return { on: true, text: "Active now" };
  if (d < 3600e3) return { on: false, text: `Active ${Math.round(d / 60e3)}m ago` };
  if (d < 86400e3) return { on: false, text: `Active ${Math.round(d / 3600e3)}h ago` };
  return { on: false, text: `Active ${Math.round(d / 86400e3)}d ago` };
}

export default function Home() {
  const { me, partnerId, my, partner, seen } = useMe();
  const { total } = useCoins();
  const streak = useStreak();
  const stories = useStories();
  const [viewer, setViewer] = useState(null);
  const [composer, setComposer] = useState(null);
  const [settings, setSettings] = useState(false);
  const [statusOpen, setStatusOpen] = useState(false);
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 30000); return () => clearInterval(t); }, []);

  const mine = stories.filter((s) => s.by === me);
  const theirs = stories.filter((s) => s.by === partnerId);
  const theirsUnseen = theirs.some((s) => !s.seenBy?.[me]);
  const pr = presence(seen?.[partnerId]);
  const hr = new Date().getHours();
  const greet = hr < 5 ? "Up late" : hr < 12 ? "Good morning" : hr < 17 ? "Good afternoon" : "Good evening";

  return (
    <div className="screen fade-in">
      <div className="topbar">
        <button onClick={() => setSettings(true)} aria-label="Settings"><Avatar p={my} size={34} /></button>
        <button className="presence" onClick={() => nav.go("chat")}>
          <Avatar p={partner} size={26} online={pr.on} />
          <span className="pr-name">{partner?.name}</span>
          <span className={"pr-text" + (pr.on ? " on" : "")}>{pr.on ? "Active now" : pr.text.replace("Active ", "")}</span>
        </button>
        <div className="grow" />
        <span className="mini-pill" title="Day streak"><Icon name="flame" size={14} fill="#FF7A45" stroke={0} />{streak}</span>
        <button className="mini-pill" onClick={() => nav.go("baby")}><Coin size={14} />{total}</button>
        <BellButton />
      </div>

      {/* Stories, Instagram style */}
      <div className="stories big">
        <button className="story-b" onClick={() => (mine.length ? setViewer({ list: mine, i: 0 }) : setComposer({}))}>
          <div className={"story-ring" + (mine.length ? " seen" : " add")}>
            <div>{mine.length ? <StoryThumb p={mine[mine.length - 1]} /> : <Avatar p={my} size={70} />}</div>
            <span className="plus" onClick={(e) => { e.stopPropagation(); setComposer({}); }}><Icon name="plus" size={14} stroke={3} /></span>
          </div>
          <span>Your story</span>
        </button>
        {theirs.length > 0 ? (
          <button className="story-b" onClick={() => setViewer({ list: theirs, i: Math.max(0, theirs.findIndex((s) => !s.seenBy?.[me])) })}>
            <div className={"story-ring" + (theirsUnseen ? " glow" : " seen")}><div><StoryThumb p={theirs[theirs.length - 1]} /></div>{theirs.length > 1 && <span className="story-count">{theirs.length}</span>}</div>
            <span>{partner?.name}</span>
          </button>
        ) : (
          <div className="story-b" style={{ opacity: .55 }}>
            <div className="story-ring seen"><div><Avatar p={partner} size={70} /></div></div>
            <span>{partner?.name}</span>
          </div>
        )}
        <PastDays onOpen={(list) => setViewer({ list, i: 0 })} />
      </div>

      <div className="lg-head" style={{ paddingTop: 10 }}>
        <div className="lg-sub">{greet}, {my.name}</div>
        <h1>Today with <em>{partner?.name}</em></h1>
        <button className="status-chip" onClick={() => setStatusOpen(true)}>{my.status ? `Your status: ${my.status}` : "＋ Set your status"}{partner?.status ? ` · ${partner.name}: ${partner.status}` : ""}</button>
      </div>

      <PushCard ps={pushState()} compact />
      <GettingStarted onStory={() => setComposer({})} />

      <DailyQuestion />
      <SundayCard />

      <div className="sec"><h2>Feel close</h2></div>
      <div className="tap-zone">
        <ThinkingOfYou />
        <HoldHands />
      </div>

      <BabyMini />

      {viewer && <StoryViewer posts={viewer.list} start={viewer.i} onClose={() => setViewer(null)} />}
      {composer && <Composer prompt={composer.prompt} onClose={() => setComposer(null)} />}
      <Settings open={settings} onClose={() => setSettings(false)} />
      <StatusSheet open={statusOpen} onClose={() => setStatusOpen(false)} />
    </div>
  );
}

export function StoryThumb({ p }) {
  if (p.media) return <img src={p.media} alt="" />;
  return <div className="story-text-thumb" style={{ background: p.bg || "var(--accent)" }}>{(p.text || "").slice(0, 24)}</div>;
}

function PastDays({ onOpen }) {
  const posts = useList("posts");
  const groups = useMemo(() => {
    const g = {};
    posts.filter((p) => Date.now() - p.ts >= 86400e3).forEach((p) => { const k = todayKey(new Date(p.ts)); (g[k] = g[k] || []).push(p); });
    return Object.entries(g).sort((a, b) => b[0].localeCompare(a[0])).slice(0, 6);
  }, [posts]);
  return groups.map(([k, list]) => (
    <button key={k} className="story-b" onClick={() => onOpen(list)}>
      <div className="story-ring seen"><div><StoryThumb p={list[list.length - 1]} /></div></div>
      <span>{new Date(k + "T12:00").toLocaleDateString([], { weekday: "short", day: "numeric" })}</span>
    </button>
  ));
}

function StatusSheet({ open, onClose }) {
  const { me } = useMe();
  const [custom, setCustom] = useState("");
  const set = (s) => { store.put("profiles", me, { status: s, statusAt: Date.now() }, { merge: true }); onClose(); };
  return (
    <Sheet open={open} onClose={onClose} title="What are you up to?">
      <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
        {STATUSES.map((s) => <button key={s} className="chip" onClick={() => set(s)}>{s}</button>)}
        <button className="chip" onClick={() => set("")}>Clear</button>
      </div>
      <div className="row" style={{ marginTop: 16 }}>
        <input className="field" placeholder="Something else… ✨" value={custom} onChange={(e) => setCustom(e.target.value)} maxLength={28} />
        <button className="btn sm" onClick={() => custom.trim() && set(custom.trim())}>Set</button>
      </div>
    </Sheet>
  );
}

/* ---------- Daily question (locked until both answer) ---------- */
export function questionFor(day = todayKey()) {
  const n = dayNumber(day);
  const [q, s] = DAILY_QUESTIONS[((n * 7) % DAILY_QUESTIONS.length + DAILY_QUESTIONS.length) % DAILY_QUESTIONS.length];
  return { q, s, n };
}
function DailyQuestion() {
  const { me, partnerId, my, partner } = useMe();
  const answers = useCol("answers");
  const day = todayKey();
  const { q, s } = questionFor(day);
  const mine = answers[`${day}_${me}`];
  const theirs = answers[`${day}_${partnerId}`];
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  // Once both answers are revealed and I've seen them, the card leaves my Home (it's kept in Us → Our answers).
  const mountedAt = useRef(Date.now());
  const seenBefore = mine?.seenTheirsAt && mine.seenTheirsAt < mountedAt.current - 1000;
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    if (mine && theirs && !mine.seenTheirsAt) store.put("answers", `${day}_${me}`, { seenTheirsAt: Date.now() }, { merge: true });
  }, [!!mine, !!theirs]);
  if ((mine && theirs && seenBefore) || hidden) return null;
  const send = async () => {
    if (!text.trim()) return;
    const both = !!theirs;
    await store.put("answers", `${day}_${me}`, { day, q, text: text.trim(), ts: Date.now() }, {
      notify: both ? N(`🔓 ${myNameForPartner()} answered too!`, "Your answers are unlocked. Go see 👀", "/#home") : N(`💭 ${myNameForPartner()} answered today's question`, "Answer yours to unlock theirs 🔒", "/#home"),
    });
    earn(`q_${day}_${me}`, 10, "Answered today's question");
    markActive();
    if (both) burst("hearts");
    setOpen(false); setText("");
  };
  return (
    <div className="card q-card pad-lg" style={{ marginTop: 18 }}>
      <div className="eyebrow">💭 Today's question <span className="pill" style={{ background: "rgba(255,255,255,.2)", color: "#fff" }}>{SPICE[s]}</span></div>
      <div className="q-text">{q}</div>
      {!mine ? (<>
        {theirs && <div className="q-lock" style={{ marginBottom: 12 }}><Icon name="lock" size={18} /> {my.calls} already answered. Answer to unlock!</div>}
        <button className="btn" onClick={() => setOpen(true)}>Write my answer</button>
      </>) : (<>
        <div className="q-ans"><b>You</b>{mine.text}</div>
        <div className="q-ans"><b>{my.calls}</b>{theirs ? theirs.text : <span className="row" style={{ gap: 8, opacity: .9 }}><Icon name="lock" size={16} /> Waiting for {partner?.name} to answer…</span>}</div>
        {!theirs && <button className="btn" style={{ marginTop: 12, background: "rgba(255,255,255,.18)", color: "#fff", boxShadow: "none" }} onClick={() => { store.notify(N(`👀 ${myNameForPartner()} is waiting`, "Answer today's question so you can both see!", "/#home")); toast("Nudged!", "👉"); }}>Nudge them 👉</button>}
        {theirs && <button className="btn" style={{ marginTop: 12 }} onClick={() => { setHidden(true); toast("Saved in Us → Our answers 💭"); }}>Done ✓</button>}
      </>)}
      <Sheet open={open} onClose={() => setOpen(false)} title="Your answer">
        <p className="display" style={{ fontSize: 19, lineHeight: 1.35, marginBottom: 14 }}>{q}</p>
        <textarea className="field" autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Be honest, they can't see it until they answer too 🔒" />
        <button className="btn" style={{ marginTop: 14 }} onClick={send} disabled={!text.trim()}>Lock it in 🔒</button>
      </Sheet>
    </div>
  );
}

function SundayCard() {
  const { me, partnerId, my } = useMe();
  const letters = useCol("letters");
  const wk = sundayKey();
  const mine = letters[`${wk}_${me}`];
  const theirs = letters[`${wk}_${partnerId}`];
  if (!isSunday() && !(new Date().getDay() >= 5 && !mine)) return null;
  // Finished: mine is written, and theirs is opened (or not due yet)
  if (mine && (!isSunday() || (theirs && theirs.readBy?.[me]))) return null;
  return (
    <button className="letter-hero" style={{ marginTop: 14, width: "100%", textAlign: "left" }} onClick={() => nav.go("us", "letters")}>
      <span className="env">💌</span>
      <div className="eyebrow">Sunday letter</div>
      <h2 style={{ marginTop: 6 }}>{theirs && isSunday() ? `${my.calls} wrote you a letter` : mine ? "Your letter is sealed 💗" : isSunday() ? "It's letter day. Write a long one." : "Sunday's coming. Start your letter?"}</h2>
      <div className="row" style={{ marginTop: 14, gap: 8 }}><span className="pill">{mine ? "✓ Yours sent" : "✍️ Yours not written"}</span><span className="pill ink">{theirs ? "💌 Theirs arrived" : "⏳ Theirs pending"}</span></div>
    </button>
  );
}

function ThinkingOfYou() {
  const { me, partnerId } = useMe();
  const taps = useList("taps");
  const today = todayKey();
  const got = taps.filter((t) => t.by === partnerId && todayKey(new Date(t.ts)) === today).length;
  const last = useRef(0);
  const [rip, setRip] = useState([]);
  const tap = async (e) => {
    haptic(30);
    const r = e.currentTarget.getBoundingClientRect();
    setRip((x) => [...x.slice(-4), { k: Date.now(), x: e.clientX - r.left - 15, y: e.clientY - r.top - 15 }]);
    const shouldPush = Date.now() - last.current > 30000;
    last.current = Date.now();
    await store.put("taps", "t" + Date.now() + me, { ts: Date.now() }, shouldPush ? { notify: N(`💗 ${myNameForPartner()} is thinking of you`, "Right now. This very second.", "/#home") } : {});
    if (shouldPush) toast(`Sent! They'll feel it 💗`);
    earn(`tap_${today}_${me}`, 2, "Sent love", true);
    markActive();
  };
  return (
    <button className="card tap-btn" onClick={tap}>
      {rip.map((r) => <span key={r.k} className="ripple" style={{ left: r.x, top: r.y }} />)}
      <div className="tap-ic" style={{ background: "color-mix(in srgb, var(--accent) 14%, transparent)" }}>💗</div>
      <div><h4>Thinking of you</h4><p>{got ? `They sent you ${got} today 🥹` : "One tap, they feel it"}</p></div>
    </button>
  );
}

function HoldHands() {
  const { me, partnerId, my } = useMe();
  const pres = useCol("presence");
  const [holding, setHolding] = useState(false);
  const iv = useRef(), notified = useRef(0);
  const theirs = pres[partnerId]?.holding && Date.now() - pres[partnerId].holding < 4000;
  const both = holding && theirs;
  useEffect(() => { if (both) { burst("hearts"); haptic(60); earn(`hold_${todayKey()}`, 15, "Held hands 🤲"); markActive(); } }, [both]);
  const start = () => {
    setHolding(true); haptic(20); store.fast++;
    const beat = () => store.put("presence", me, { holding: Date.now() });
    beat(); iv.current = setInterval(beat, 1500);
    if (Date.now() - notified.current > 120000 && !theirs) {
      notified.current = Date.now();
      store.notify(N(`🤲 ${myNameForPartner()} is holding your hand`, "Open Lovebirds and hold back, right now!", "/#home"));
    }
  };
  const stop = () => { setHolding(false); store.fast = Math.max(0, store.fast - 1); clearInterval(iv.current); store.put("presence", me, { holding: 0 }); };
  return (
    <button className={"card tap-btn hold-btn" + (holding ? " active" : "") + (both ? " both" : "")} onPointerDown={start} onPointerUp={stop} onPointerLeave={() => holding && stop()} onContextMenu={(e) => e.preventDefault()} style={{ userSelect: "none", WebkitUserSelect: "none" }}>
      <div className="tap-ic" style={{ background: "#FFF0C7" }}>{both ? "💞" : "🤲"}</div>
      <div><h4>{both ? "Holding hands" : "Hold together"}</h4><p>{both ? "You're both here 🥹" : theirs ? `${my.calls} is holding! Hold back` : holding ? `Waiting for ${my.calls}…` : "Press & hold at the same time"}</p></div>
    </button>
  );
}

export function Countdown() {
  const meta = useCol("meta").main || {};
  const [open, setOpen] = useState(false);
  const [d, setD] = useState(meta.visit || "");
  const [label, setLabel] = useState(meta.visitLabel || "");
  const days = meta.visit ? Math.ceil((new Date(meta.visit + "T00:00").getTime() - Date.now()) / 86400e3) : null;
  const save = () => { store.put("meta", "main", { visit: d, visitLabel: label }, { merge: true, notify: N("✈️ Countdown set!", `${label || "Next visit"}: ${new Date(d + "T00:00").toLocaleDateString()}`) }); setOpen(false); };
  return (
    <>
      <button className="card countdown" style={{ marginTop: 14, width: "100%", textAlign: "left" }} onClick={() => setOpen(true)}>
        {days !== null && days >= 0 ? (<>
          <div className="cd-num">{days}</div>
          <div className="grow"><div className="eyebrow">✈️ {days === 0 ? "Today!!" : days === 1 ? "day to go" : "days to go"}</div><b style={{ fontSize: 17 }}>{meta.visitLabel || "Until we're together"}</b><div className="tiny muted">{new Date(meta.visit + "T00:00").toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}</div></div>
        </>) : (<>
          <div className="tap-ic" style={{ background: "#E4F0FF", fontSize: 26, width: 52, height: 52, borderRadius: 16, display: "grid", placeItems: "center" }}>✈️</div>
          <div className="grow"><b style={{ fontSize: 16 }}>When do we see each other?</b><div className="tiny muted">Set a countdown for your next visit</div></div>
          <Icon name="right" />
        </>)}
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Next time together">
        <span className="label">Date</span>
        <input type="date" className="field" value={d} onChange={(e) => setD(e.target.value)} />
        <span className="label">What's the plan?</span>
        <input className="field" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Lagos trip 🌴" />
        <button className="btn" style={{ marginTop: 18 }} disabled={!d} onClick={save}>Start the countdown</button>
      </Sheet>
    </>
  );
}

function BabyMini() {
  const baby = useCol("baby").main;
  const { me } = useMe();
  if (!baby) return (
    <button className="card" style={{ marginTop: 14, width: "100%", textAlign: "left", display: "flex", gap: 14, alignItems: "center" }} onClick={() => nav.go("baby")}>
      <div style={{ fontSize: 44 }}>🍼</div>
      <div className="grow"><b style={{ fontSize: 16 }}>Ready to have a baby? 👀</b><div className="tiny muted">Raise a little one together. Feed, bathe, dress and watch them grow.</div></div>
      <Icon name="right" />
    </button>
  );
  const mood = moodOf(baby);
  const low = Object.keys(STATS).map((k) => [k, statValue(baby, k)]).sort((a, b) => a[1] - b[1])[0];
  const myTurn = baby.turn?.feed === me;
  return (
    <button className="card mini-baby" style={{ marginTop: 14, width: "100%", textAlign: "left" }} onClick={() => nav.go("baby")}>
      <div style={{ width: 70, height: 84, flex: "none" }}><BabySVG baby={baby} mood={mood} size={70} /></div>
      <div className="grow">
        <b style={{ fontSize: 17 }}>{baby.name}</b>
        <div className="tiny muted" style={{ marginBottom: 8 }}>{mood === "happy" ? "is so happy 🥰" : mood === "sleep" ? "is sleeping 💤" : mood === "cry" ? "is crying! 😭" : `needs ${STATS[low[0]].label.toLowerCase()} ${STATS[low[0]].icon}`}{myTurn ? " · your turn to feed" : ""}</div>
        <div className="bar"><i style={{ width: low[1] + "%", background: STATS[low[0]].color }} /></div>
      </div>
      <Icon name="right" />
    </button>
  );
}

function GettingStarted({ onStory }) {
  const { me, my } = useMe();
  const posts = useList("posts", (p) => p.by === me);
  const answers = useList("answers", (a) => a.by === me);
  const msgs = useList("messages", (m) => m.by === me);
  const games = useList("games");
  const letters = useList("letters", (l) => l.by === me);
  const baby = useCol("baby").main;
  const ps = pushState();
  if (my.gsHidden) return null;
  const items = [
    { k: "push", t: "Turn on notifications", d: "So you know the moment they need you", done: ps === "granted" || ps === "demo", go: () => enablePush() },
    { k: "story", t: "Post your first POV", d: "Snap what you're looking at right now", done: posts.length > 0, go: onStory },
    { k: "q", t: "Answer today's question", d: "It unlocks their answer", done: answers.length > 0, go: () => document.querySelector(".q-card")?.scrollIntoView({ behavior: "smooth", block: "center" }) },
    { k: "chat", t: "Send a message", d: "Text, voice note or sticker", done: msgs.length > 0, go: () => nav.go("chat") },
    { k: "game", t: "Play your first game", d: "Quiz Master is a great start", done: games.length > 0, go: () => nav.go("play") },
    { k: "baby", t: "Have your baby", d: "Answer a few questions and meet them", done: !!baby, go: () => nav.go("baby") },
    { k: "letter", t: "Write a Sunday letter", d: "Long, sealed until Sunday", done: letters.length > 0, go: () => nav.go("us", "letters") },
  ];
  const n = items.filter((i) => i.done).length;
  if (n === items.length) return null;
  return (
    <div className="card" style={{ marginTop: 14 }}>
      <div className="row">
        <div className="grow"><div className="eyebrow">Getting started</div><b style={{ fontFamily: "var(--display)", fontSize: 17 }}>Your first steps together</b></div>
        <button className="btn xs plain" onClick={() => store.put("profiles", me, { gsHidden: true }, { merge: true })}>Hide</button>
      </div>
      <div className="gs-bar"><i style={{ width: (n / items.length) * 100 + "%" }} /></div>
      <div className="tiny muted" style={{ fontWeight: 600 }}>{n} of {items.length} done</div>
      <div style={{ marginTop: 6 }}>
        {items.map((it) => (
          <button key={it.k} className={"gs-item" + (it.done ? " done" : "")} onClick={() => !it.done && it.go()}>
            <span className="gs-check">{it.done && <Icon name="check" size={15} stroke={3} />}</span>
            <div className="grow"><b>{it.t}</b><span>{it.d}</span></div>
            {!it.done && <Icon name="right" size={18} />}
          </button>
        ))}
      </div>
    </div>
  );
}
