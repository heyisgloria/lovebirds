import React, { useEffect, useMemo, useState } from "react";
import { store, useMe, useList, useCol, todayKey, sundayKey, isSunday, timeAgo, uid as newId } from "../lib/store";
import { Icon, Avatar, Header, Sheet, toast, burst, Segmented, Empty } from "../ui";
import { earn, myNameForPartner, N, markActive, useStreak, useCoins } from "../lib/love";
import { OPEN_WHEN } from "../data/content";
import { DEFS } from "../games/games";
import { StoryViewer } from "./Stories";
import { questionFor, Countdown } from "./Home";
import Letters from "./Letters";

export default function Us({ overlay, clearOverlay }) {
  const { me, partnerId, my, partner } = useMe();
  const [open, setOpen] = useState(overlay || null);
  const [period, setPeriod] = useState("week");
  useEffect(() => { if (overlay) { setOpen(overlay); clearOverlay(); } }, [overlay]);
  const letters = useCol("letters");
  const posts = useList("posts");
  const answers = useList("answers");
  const msgs = useList("messages");
  const games = useList("games", (g) => g.status === "done");
  const taps = useList("taps");
  const baby = useCol("baby").main;
  const streak = useStreak();
  const wk = sundayKey();
  const myLetter = letters[`${wk}_${me}`], theirLetter = letters[`${wk}_${partnerId}`];
  const ow = useList("openwhen", (o) => o.by === partnerId && !o.opened);
  const firstDay = Math.min(...[my.joinedAt, partner?.joinedAt].filter(Boolean), Date.now());
  const days = Math.max(1, Math.ceil((Date.now() - firstDay) / 86400e3));

  const since = period === "week" ? Date.now() - 7 * 86400e3 : Date.now() - 30 * 86400e3;
  const inP = (t) => (t || 0) >= since;
  const count = (list, by) => list.filter((x) => inP(x.ts) && (!by || x.by === by)).length;
  const pMsgs = { [me]: count(msgs, me), [partnerId]: count(msgs, partnerId) };
  const pPosts = posts.filter((p) => inP(p.ts));
  const pGames = games.filter((g) => inP(g.endedAt));
  const wins = { [me]: pGames.filter((g) => g.winner === me).length, [partnerId]: pGames.filter((g) => g.winner === partnerId).length };
  const bothAnswered = [...new Set(answers.filter((a) => inP(a.ts)).map((a) => a.day))].filter((d) => answers.some((a) => a.day === d && a.by === me) && answers.some((a) => a.day === d && a.by === partnerId)).length;
  const care = (baby?.log || []).filter((l) => inP(l.t));
  const careBy = { [me]: care.filter((l) => l.by === me).length, [partnerId]: care.filter((l) => l.by === partnerId).length };
  const fav = Object.entries(pGames.reduce((a, g) => ({ ...a, [g.type]: (a[g.type] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1])[0];
  const Bar = ({ label, a, b, emoji }) => { const t = a + b || 1; return (
    <div className="ov-bar"><div className="row"><span className="grow">{emoji} {label}</span><b>{a} · {b}</b></div><div className="ov-track"><i style={{ width: (a / t) * 100 + "%" }} /><i style={{ width: (b / t) * 100 + "%" }} /></div></div>
  ); };

  const close = () => setOpen(null);
  return (
    <div className="screen fade-in">
      <Header sub={`${my.name} & ${partner?.name} · ${days} days together here`} title={<>Just <em>us</em></>} />

      <div className="card">
        <div className="row" style={{ marginBottom: 12 }}>
          <div className="grow"><div className="eyebrow">Your {period === "week" ? "week" : "month"} together</div></div>
          <div style={{ width: 170 }}><Segmented value={period} onChange={setPeriod} options={[{ v: "week", l: "Week" }, { v: "month", l: "Month" }]} /></div>
        </div>
        <div className="ov-stats">
          {[[streak, "day streak 🔥"], [pPosts.length, "stories"], [bothAnswered, "questions together"], [pGames.length, "games played"]].map(([n, l]) => (
            <div key={l}><b>{n}</b><span>{l}</span></div>
          ))}
        </div>
        <div className="ov-legend"><span><i style={{ background: "var(--accent)" }} />You</span><span><i style={{ background: "#F5A524" }} />{partner?.name}</span></div>
        <Bar emoji="💬" label="Messages sent" a={pMsgs[me]} b={pMsgs[partnerId]} />
        <Bar emoji="📸" label="Stories posted" a={pPosts.filter((p) => p.by === me).length} b={pPosts.filter((p) => p.by === partnerId).length} />
        <Bar emoji="👑" label="Games won" a={wins[me]} b={wins[partnerId]} />
        {baby && <Bar emoji="🍼" label={`Took care of ${baby.name}`} a={careBy[me]} b={careBy[partnerId]} />}
        <Bar emoji="💗" label="Thinking-of-you taps" a={count(taps, me)} b={count(taps, partnerId)} />
        {fav && <p className="tiny muted" style={{ marginTop: 10, fontWeight: 500 }}>Favourite game this {period}: <b>{DEFS[fav[0]]?.e} {DEFS[fav[0]]?.n}</b> ({fav[1]}×)</p>}
        {pPosts.length > 0 && (<>
          <div className="eyebrow" style={{ margin: "14px 0 8px" }}>Highlights</div>
          <div className="ov-photos">{pPosts.slice(-6).reverse().map((p) => <button key={p.id} onClick={() => setOpen("memories")}><img src={p.media} alt="" /></button>)}</div>
        </>)}
      </div>

      <button className="letter-hero" style={{ marginTop: 14, width: "100%", textAlign: "left" }} onClick={() => setOpen("letters")}>
        <span className="env">💌</span>
        <div className="eyebrow">Sunday letters</div>
        <h2 style={{ marginTop: 6 }}>{theirLetter && !myLetter ? `${partner?.name}'s letter is waiting. Write yours to open it` : myLetter ? (isSunday() && theirLetter ? `Open ${partner?.name}'s letter` : "Your letter is sealed until Sunday") : "Write this week's long letter"}</h2>
        <div className="row" style={{ marginTop: 14, gap: 8 }}><span className="pill">{myLetter ? "✓ Yours written" : "✍️ Yours pending"}</span><span className="pill ink">{theirLetter ? (isSunday() && myLetter ? "💌 Theirs arrived" : "🔒 Theirs sealed") : "⏳ Theirs pending"}</span></div>
      </button>

      <Countdown />

      <div className="sec"><h2>Keepsakes</h2></div>
      <div className="keep-grid">
        <Keep e="📮" t="Open when…" d={ow.length ? `${ow.length} sealed for you` : "Letters for hard days"} bg="#FFEFE3" on={() => setOpen("openwhen")} />
        <Keep e="📸" t="Memories" d={`${posts.length} moments saved`} bg="#FFE9EF" on={() => setOpen("memories")} />
        <Keep e="💭" t="Our answers" d={`${answers.length} answers`} bg="#F1EBFF" on={() => setOpen("answers")} />
        <Keep e="🗺️" t="Bucket list" d="Places & dreams" bg="#FFF5D6" on={() => setOpen("bucket")} />
      </div>

      <Letters open={open === "letters"} onClose={close} />
      <OpenWhen open={open === "openwhen"} onClose={close} />
      <Memories open={open === "memories"} onClose={close} />
      <Answers open={open === "answers"} onClose={close} />
      <Bucket open={open === "bucket"} onClose={close} />
    </div>
  );
}
const Keep = ({ e, t, d, bg, on }) => (
  <button className="keep" style={{ background: bg, color: "#2B1E1A" }} onClick={on}><span className="ke">{e}</span><div><h4>{t}</h4><p>{d}</p></div></button>
);

/* ---------------- Open when ---------------- */
function OpenWhen({ open, onClose }) {
  const { me, partnerId, my, partner } = useMe();
  const list = useList("openwhen");
  const [seg, setSeg] = useState("for");
  const [write, setWrite] = useState(null);
  const [text, setText] = useState("");
  const [read, setRead] = useState(null);
  const forMe = list.filter((o) => o.by === partnerId), fromMe = list.filter((o) => o.by === me);
  const save = async () => {
    await store.put("openwhen", newId(), { topic: write, text: text.trim(), ts: Date.now() }, { notify: N(`📮 ${myNameForPartner()} left you a sealed letter`, `"${write}"`, "/#us") });
    earn(`ow_${write}_${me}`, 10, "Open-when letter");
    setWrite(null); setText(""); setSeg("from");
  };
  const openIt = async (o) => {
    setRead(o);
    if (!o.opened) await store.put("openwhen", o.id, { opened: Date.now() }, { merge: true, notify: N(`🥹 ${myNameForPartner()} opened "${o.topic}"`, "Your words got to them right when they needed it", "/#us") });
  };
  return (
    <Sheet open={open} onClose={onClose} full title="Open when…">
      {read ? (<>
        <button className="btn xs plain" style={{ marginBottom: 12 }} onClick={() => setRead(null)}><Icon name="back" size={16} /> Back</button>
        <div className="eyebrow" style={{ marginBottom: 8 }}>{read.topic}</div>
        <div className="letter-paper">{read.text}<div className="sig">— {read.by === me ? my.name : partner?.name}</div></div>
      </>) : write ? (<>
        <button className="btn xs plain" style={{ marginBottom: 12 }} onClick={() => setWrite(null)}><Icon name="back" size={16} /> Back</button>
        <h3 className="display" style={{ fontSize: 22, marginBottom: 12 }}>{write}</h3>
        <textarea className="letter-paper" autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder={`Hey ${my.calls}…`} style={{ minHeight: 300 }} />
        <button className="btn" style={{ marginTop: 14 }} disabled={text.trim().length < 10} onClick={save}>Seal the envelope 📮</button>
      </>) : (<>
        <Segmented value={seg} onChange={setSeg} options={[{ v: "for", l: `For you (${forMe.length})` }, { v: "from", l: "Write one" }]} />
        <div style={{ marginTop: 16 }}>
          {seg === "for" ? (forMe.length ? forMe.map((o) => (
            <button key={o.id} className="env-card" onClick={() => openIt(o)}>
              <div className="seal" style={o.opened ? { background: "var(--bg2)", color: "var(--ink2)", boxShadow: "none" } : {}}>{o.opened ? "📖" : "💌"}</div>
              <div className="grow"><b>{o.topic}</b><div className="tiny muted">{o.opened ? `Opened ${timeAgo(o.opened)} ago` : "Sealed. Only open when it's true 🤍"}</div></div>
            </button>
          )) : <Empty emoji="📮" title="Nothing sealed yet" text={`Ask ${my.calls} to write you some 😌`} />) : (<>
            {OPEN_WHEN.map((t) => { const done = fromMe.find((o) => o.topic === t); return (
              <button key={t} className="env-card" onClick={() => setWrite(t)}>
                <div className="env-ic">{done ? "✅" : "✉️"}</div>
                <div className="grow"><b>{t}</b><div className="tiny muted">{done ? (done.opened ? `They opened it ${timeAgo(done.opened)} ago 🥹` : "Sealed, waiting") : "Write it now, they open it when they need it"}</div></div>
                <Icon name="right" />
              </button>); })}
          </>)}
        </div>
      </>)}
    </Sheet>
  );
}

/* ---------------- Time capsules ---------------- */
function Memories({ open, onClose }) {
  const { me, partnerId, my, partner } = useMe();
  const posts = useList("posts").reverse();
  const folders = useList("folders");
  const [f, setF] = useState("all");
  const [view, setView] = useState(null);
  const P = { [me]: my, [partnerId]: partner };
  const shown = posts.filter((p) => f === "all" || (f === "mine" ? p.by === me : f === "theirs" ? p.by === partnerId : p.folders?.[f]));
  const groups = useMemo(() => { const g = []; let k = null; shown.forEach((p) => { const d = todayKey(new Date(p.ts)); if (d !== k) { g.push({ d, list: [] }); k = d; } g[g.length - 1].list.push(p); }); return g; }, [shown]);
  const onThisDay = posts.filter((p) => { const d = new Date(p.ts), n = new Date(); return d.getDate() === n.getDate() && (d.getMonth() !== n.getMonth() || d.getFullYear() !== n.getFullYear()); });
  return (
    <Sheet open={open} onClose={onClose} full title="Memories">
      <div className="row" style={{ gap: 8, overflowX: "auto", paddingBottom: 6, scrollbarWidth: "none" }}>
        {[["all", "All"], ["theirs", partner?.name], ["mine", "Mine"], ...folders.map((x) => [x.id, `${x.emoji} ${x.name}`])].map(([k, l]) => <button key={k} className={"chip" + (f === k ? " on" : "")} onClick={() => setF(k)}>{l}</button>)}
      </div>
      {onThisDay.length > 0 && f === "all" && (
        <button className="card tinted" style={{ width: "100%", textAlign: "left", marginTop: 12, display: "flex", gap: 12, alignItems: "center" }} onClick={() => setView({ list: onThisDay, i: 0 })}>
          <img src={onThisDay[0].media} alt="" style={{ width: 54, height: 72, borderRadius: 12, objectFit: "cover" }} />
          <div><div className="eyebrow">🕰️ On this day</div><b>{onThisDay.length} moment{onThisDay.length > 1 ? "s" : ""} from before</b></div>
        </button>
      )}
      {groups.length === 0 && <Empty emoji="📸" title="No memories here yet" text="Every story you post is saved here forever." />}
      {groups.map((g) => (
        <div key={g.d} style={{ marginTop: 16 }}>
          <div className="eyebrow" style={{ margin: "0 4px 8px" }}>{new Date(g.d + "T12:00").toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}</div>
          <div className="mem-grid">{g.list.map((p, i) => <button key={p.id} onClick={() => setView({ list: g.list, i })}><img src={p.media} alt="" loading="lazy" /><span className="by"><Avatar p={P[p.by]} size={22} /></span></button>)}</div>
        </div>
      ))}
      {view && <StoryViewer posts={view.list} start={view.i} onClose={() => setView(null)} />}
    </Sheet>
  );
}

/* ---------------- Answers archive ---------------- */
function Answers({ open, onClose }) {
  const { me, partnerId, my, partner } = useMe();
  const answers = useCol("answers");
  const days = useMemo(() => [...new Set(Object.values(answers).map((a) => a.day))].sort().reverse(), [answers]);
  return (
    <Sheet open={open} onClose={onClose} full title="Our answers">
      {days.length === 0 && <Empty emoji="💭" title="No answers yet" text="Answer today's question on Home to start your collection." />}
      {days.map((d) => { const a = answers[`${d}_${me}`], b = answers[`${d}_${partnerId}`]; const q = a?.q || b?.q || questionFor(d).q; return (
        <div key={d} className="card" style={{ marginBottom: 12 }}>
          <div className="eyebrow">{new Date(d + "T12:00").toLocaleDateString([], { month: "short", day: "numeric" })}</div>
          <p className="display" style={{ fontSize: 17, lineHeight: 1.35, margin: "6px 0 10px" }}>{q}</p>
          <div className="row" style={{ alignItems: "flex-start", gap: 8 }}><Avatar p={my} size={26} /><p style={{ fontWeight: 600, fontSize: 15 }}>{a?.text || <span className="muted">Not answered</span>}</p></div>
          <div className="row" style={{ alignItems: "flex-start", gap: 8, marginTop: 8 }}><Avatar p={partner} size={26} /><p style={{ fontWeight: 600, fontSize: 15 }} className={a ? "" : "blurred"}>{b ? (a ? b.text : "Answer first to unlock this one") : <span className="muted">Not answered</span>}</p></div>
        </div>); })}
    </Sheet>
  );
}

/* ---------------- Songs ---------------- */
function Bucket({ open, onClose }) {
  const { me } = useMe();
  const list = useList("bucket");
  const [t, setT] = useState("");
  const [cat, setCat] = useState("✈️");
  const add = async () => { await store.put("bucket", newId(), { text: t.trim(), emoji: cat, ts: Date.now() }, { notify: N(`🗺️ New bucket list dream`, `${myNameForPartner()} added: ${cat} ${t.trim()}`, "/#us") }); setT(""); };
  const toggle = (b) => { store.put("bucket", b.id, { done: !b.done, doneAt: Date.now() }, { merge: true }); if (!b.done) burst("confetti"); };
  const todo = list.filter((b) => !b.done), done = list.filter((b) => b.done);
  return (
    <Sheet open={open} onClose={onClose} full title="Our bucket list">
      <div className="row" style={{ gap: 6, marginBottom: 10 }}>{["✈️", "🍝", "🏠", "💍", "🎢", "🌅", "📍"].map((e) => <button key={e} className={"chip" + (cat === e ? " acc" : "")} onClick={() => setCat(e)}>{e}</button>)}</div>
      <div className="row"><input className="field" value={t} onChange={(e) => setT(e.target.value)} placeholder="Paris for our anniversary…" onKeyDown={(e) => e.key === "Enter" && t.trim() && add()} /><button className="btn sm" disabled={!t.trim()} onClick={add}>Add</button></div>
      <div className="list" style={{ marginTop: 16 }}>
        {todo.map((b) => <button key={b.id} className="li" onClick={() => toggle(b)}><span style={{ fontSize: 22 }}>{b.emoji}</span><span className="grow">{b.text}</span><span style={{ width: 24, height: 24, borderRadius: 8, border: "2px solid var(--ink3)" }} /></button>)}
        {!todo.length && <div className="li muted">Dream big, together ✨</div>}
      </div>
      {done.length > 0 && (<><div className="sec"><h2>Done together 🥹</h2></div><div className="list">{done.map((b) => <button key={b.id} className="li" onClick={() => toggle(b)} style={{ opacity: .7 }}><span style={{ fontSize: 22 }}>{b.emoji}</span><span className="grow" style={{ textDecoration: "line-through" }}>{b.text}</span><Icon name="check" style={{ color: "var(--mint)" }} /></button>)}</div></>)}
    </Sheet>
  );
}

/* ---------------- Mood calendar ---------------- */
