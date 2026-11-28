import React, { useEffect, useMemo, useState } from "react";
import { store, useMe, useList, useCol, todayKey, sundayKey, isSunday, timeAgo, uid as newId } from "../lib/store";
import { Icon, Avatar, Header, Sheet, toast, burst, Segmented, Empty } from "../ui";
import { earn, myNameForPartner, N, markActive, useStreak, useCoins } from "../lib/love";
import { OPEN_WHEN, MOODS } from "../data/content";
import { StoryViewer } from "./Stories";
import { questionFor } from "./Home";

export default function Us({ overlay, clearOverlay }) {
  const { me, partnerId, my, partner } = useMe();
  const [open, setOpen] = useState(overlay || null);
  useEffect(() => { if (overlay) { setOpen(overlay); clearOverlay(); } }, [overlay]);
  const letters = useCol("letters");
  const posts = useList("posts");
  const answers = useList("answers");
  const streak = useStreak();
  const { list: coins } = useCoins();
  const wk = sundayKey();
  const myLetter = letters[`${wk}_${me}`], theirLetter = letters[`${wk}_${partnerId}`];
  const ow = useList("openwhen", (o) => o.by === partnerId && !o.opened);
  const firstDay = Math.min(...[my.joinedAt, partner?.joinedAt].filter(Boolean), Date.now());
  const days = Math.max(1, Math.ceil((Date.now() - firstDay) / 86400e3));

  const close = () => setOpen(null);
  return (
    <div className="screen fade-in">
      <Header sub={`${my.name} & ${partner?.name}`} title={<>Just <em className="serif-i">us</em></>} />

      <div className="card" style={{ display: "flex", justifyContent: "space-around", textAlign: "center", padding: "16px 8px" }}>
        {[[days, "days in the nest"], [streak, "day streak 🔥"], [posts.length, "moments"], [answers.length, "answers"]].map(([n, l]) => (
          <div key={l}><div className="display" style={{ fontSize: 24, fontWeight: 700, color: "var(--accent)" }}>{n}</div><div className="tiny muted" style={{ fontWeight: 700 }}>{l}</div></div>
        ))}
      </div>

      <button className="letter-hero" style={{ marginTop: 14, width: "100%", textAlign: "left" }} onClick={() => setOpen("letters")}>
        <span className="env">💌</span>
        <div className="eyebrow">Sunday letters</div>
        <h2 style={{ marginTop: 6 }}>{isSunday() && theirLetter ? `Open ${my.calls}'s letter` : myLetter ? "Your letter is sealed until Sunday" : "Write this week's long letter"}</h2>
        <p className="tiny" style={{ fontWeight: 700, marginTop: 8, opacity: .7 }}>Every Sunday you both get one long, lovely letter. No short texts allowed.</p>
        <div className="row" style={{ marginTop: 14, gap: 8 }}><span className="pill">{myLetter ? "✓ Yours written" : "✍️ Yours pending"}</span><span className="pill ink">{theirLetter ? (isSunday() ? "💌 Theirs arrived" : "🔒 Theirs sealed") : "⏳ Theirs pending"}</span></div>
      </button>

      <div className="sec"><h2>Keepsakes</h2></div>
      <div className="keep-grid">
        <Keep e="📮" t="Open when…" d={ow.length ? `${ow.length} sealed for you` : "Letters for hard days"} bg="#FFEFE3" on={() => setOpen("openwhen")} />
        <Keep e="⏳" t="Time capsules" d="Unlock on a future date" bg="#EAF1FF" on={() => setOpen("capsules")} />
        <Keep e="📸" t="Memories" d={`${posts.length} moments saved`} bg="#FFE9EF" on={() => setOpen("memories")} />
        <Keep e="💭" t="Our answers" d="Every daily question" bg="#F1EBFF" on={() => setOpen("answers")} />
        <Keep e="🎵" t="Song of the day" d="Our shared soundtrack" bg="#E5F6EE" on={() => setOpen("songs")} />
        <Keep e="🗺️" t="Bucket list" d="Places & dreams" bg="#FFF5D6" on={() => setOpen("bucket")} />
        <Keep e="🎨" t="Mood calendar" d="Our hearts, day by day" bg="#FFE6E0" on={() => setOpen("moods")} />
        <Keep e="🪙" t="Coin history" d={`${coins.length} rewards`} bg="#FFF0C7" on={() => setOpen("coins")} />
      </div>

      <Letters open={open === "letters"} onClose={close} />
      <OpenWhen open={open === "openwhen"} onClose={close} />
      <Capsules open={open === "capsules"} onClose={close} />
      <Memories open={open === "memories"} onClose={close} />
      <Answers open={open === "answers"} onClose={close} />
      <Songs open={open === "songs"} onClose={close} />
      <Bucket open={open === "bucket"} onClose={close} />
      <MoodCal open={open === "moods"} onClose={close} />
      <CoinLog open={open === "coins"} onClose={close} />
    </div>
  );
}
const Keep = ({ e, t, d, bg, on }) => (
  <button className="keep" style={{ background: bg, color: "#2B1E1A" }} onClick={on}><span className="ke">{e}</span><div><h4>{t}</h4><p>{d}</p></div></button>
);

/* ---------------- Sunday letters ---------------- */
function Letters({ open, onClose }) {
  const { me, partnerId, my, partner } = useMe();
  const letters = useCol("letters");
  const wk = sundayKey();
  const today = todayKey();
  const mine = letters[`${wk}_${me}`];
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState("");
  const [reading, setReading] = useState(null);
  useEffect(() => { if (writing) setText(mine?.text || (() => { try { return localStorage.getItem("lb_letter_draft") || ""; } catch { return ""; } })()); }, [writing]);
  useEffect(() => { if (writing) try { localStorage.setItem("lb_letter_draft", text); } catch {} }, [text]);
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const weeks = useMemo(() => {
    const w = {};
    Object.values(letters).forEach((l) => { (w[l.week] = w[l.week] || {})[l.by] = l; });
    return Object.entries(w).sort((a, b) => b[0].localeCompare(a[0]));
  }, [letters]);
  const send = async () => {
    const sun = isSunday();
    await store.put("letters", `${wk}_${me}`, { week: wk, text: text.trim(), ts: Date.now() }, {
      notify: sun ? N(`💌 ${myNameForPartner()}'s Sunday letter arrived`, "Grab a tea. This one's long 🥹", "/#us") : N(`✍️ ${myNameForPartner()} sealed your Sunday letter`, "It opens on Sunday. No peeking 💌", "/#us"),
    });
    try { localStorage.removeItem("lb_letter_draft"); } catch {}
    earn(`letter_${wk}_${me}`, 25, "Wrote a Sunday letter");
    markActive(); burst("hearts"); setWriting(false);
  };
  return (
    <Sheet open={open} onClose={onClose} full title="Sunday letters">
      {!writing && !reading && (<>
        <div className="letter-hero">
          <span className="env">✍️</span>
          <div className="eyebrow">This week · Sunday {new Date(wk + "T12:00").toLocaleDateString([], { month: "short", day: "numeric" })}</div>
          <h2 style={{ marginTop: 6 }}>{mine ? "Sealed with love 💗" : `Write ${my.calls} something long`}</h2>
          <p className="tiny" style={{ fontWeight: 700, opacity: .7, margin: "8px 0 14px" }}>Tell them about your week, what you miss, what you're dreaming about. Letters open on Sunday.</p>
          <button className="btn" onClick={() => setWriting(true)}>{mine ? "Edit my letter" : "Start writing"}</button>
        </div>
        <div className="sec"><h2>Our letters</h2></div>
        {weeks.length === 0 && <Empty emoji="💌" title="No letters yet" text="Your first Sunday letter will live here forever." />}
        {weeks.map(([w, byU]) => (
          <div key={w} style={{ marginBottom: 12 }}>
            <div className="eyebrow" style={{ margin: "0 4px 8px" }}>{new Date(w + "T12:00").toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}</div>
            {[partnerId, me].map((u) => { const l = byU[u]; if (!l) return null; const locked = u !== me && today < w; return (
              <button key={u} className="env-card" onClick={() => !locked && setReading(l)}>
                <div className="seal">{locked ? <Icon name="lock" size={22} /> : "💌"}</div>
                <div className="grow"><b>{u === me ? "From you" : `From ${partner?.name}`}</b><div className="tiny muted">{locked ? `Opens Sunday · ${l.text.split(/\s+/).length} words waiting` : `${l.text.split(/\s+/).length} words · ${timeAgo(l.ts)} ago`}</div></div>
                {!locked && <Icon name="right" />}
              </button>); })}
          </div>
        ))}
      </>)}
      {writing && (<>
        <div className="row" style={{ marginBottom: 10 }}><button className="btn xs plain" onClick={() => setWriting(false)}>Cancel</button><div className="grow" /><span className="pill ink">{words} words {words < 150 ? "· aim for 150+" : "✨"}</span></div>
        <textarea className="letter-paper" autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder={`My dearest ${my.calls},\n\nThis week…`} />
        <button className="btn" style={{ marginTop: 14 }} disabled={words < 20} onClick={send}>Seal it with a kiss 💋</button>
        {words < 20 && <p className="center tiny muted" style={{ marginTop: 8, fontWeight: 700 }}>A Sunday letter needs at least 20 words 😌</p>}
      </>)}
      {reading && (<>
        <button className="btn xs plain" style={{ marginBottom: 12 }} onClick={() => setReading(null)}><Icon name="back" size={16} /> Back</button>
        <div className="letter-paper">{reading.text}<div className="sig">— {reading.by === me ? my.name : partner?.name}</div></div>
        {reading.by !== me && <button className="btn ghost" style={{ marginTop: 14 }} onClick={() => { store.notify(N(`🥹 ${myNameForPartner()} read your letter`, "And they're probably crying a little", "/#us")); toast("They'll know you loved it", "🥹"); }}>I loved it 🥹</button>}
      </>)}
    </Sheet>
  );
}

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
function Capsules({ open, onClose }) {
  const { me, my, partner } = useMe();
  const list = useList("capsules").sort((a, b) => a.unlock.localeCompare(b.unlock));
  const [form, setForm] = useState(null);
  const [read, setRead] = useState(null);
  const today = todayKey();
  const save = async () => {
    await store.put("capsules", newId(), { ...form, ts: Date.now() }, { notify: N(`⏳ ${myNameForPartner()} buried a time capsule`, `It unlocks on ${new Date(form.unlock + "T12:00").toLocaleDateString()}`, "/#us") });
    setForm(null);
  };
  return (
    <Sheet open={open} onClose={onClose} full title="Time capsules">
      {read ? (<>
        <button className="btn xs plain" style={{ marginBottom: 12 }} onClick={() => setRead(null)}><Icon name="back" size={16} /> Back</button>
        <div className="eyebrow" style={{ marginBottom: 8 }}>{read.title} · written {new Date(read.ts).toLocaleDateString()}</div>
        <div className="letter-paper">{read.text}<div className="sig">— {read.by === me ? my.name : partner?.name}</div></div>
      </>) : form ? (<>
        <span className="label">Title</span><input className="field" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Read on our anniversary" />
        <span className="label">Unlocks on</span><input type="date" className="field" min={today} value={form.unlock} onChange={(e) => setForm({ ...form, unlock: e.target.value })} />
        <span className="label">Message to the future</span><textarea className="field" style={{ minHeight: 200 }} value={form.text} onChange={(e) => setForm({ ...form, text: e.target.value })} placeholder="Dear future us…" />
        <button className="btn" style={{ marginTop: 16 }} disabled={!form.title || !form.unlock || !form.text.trim()} onClick={save}>Bury it ⏳</button>
      </>) : (<>
        <button className="btn" onClick={() => setForm({ title: "", unlock: "", text: "" })}><Icon name="plus" size={18} /> New time capsule</button>
        <div style={{ marginTop: 16 }}>
          {list.length === 0 && <Empty emoji="⏳" title="No capsules yet" text="Write to your future selves: your anniversary, your reunion, a year from now." />}
          {list.map((c) => { const locked = today < c.unlock; const days = Math.ceil((new Date(c.unlock + "T00:00") - Date.now()) / 86400e3); return (
            <button key={c.id} className="env-card" onClick={() => !locked && setRead(c)}>
              <div className="env-ic" style={{ background: locked ? "#EAF1FF" : "#E5F6EE" }}>{locked ? "🔒" : "🎉"}</div>
              <div className="grow"><b>{c.title}</b><div className="tiny muted">{locked ? `Unlocks in ${days} day${days === 1 ? "" : "s"}` : "Unlocked! Tap to read"} · by {c.by === me ? "you" : partner?.name}</div></div>
            </button>); })}
        </div>
      </>)}
    </Sheet>
  );
}

/* ---------------- Memories (story archive + folders) ---------------- */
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
function Songs({ open, onClose }) {
  const { me, partnerId, my, partner } = useMe();
  const songs = useList("songs").reverse();
  const [f, setF] = useState({ title: "", artist: "", why: "", link: "" });
  const P = { [me]: my, [partnerId]: partner };
  const today = songs.find((s) => s.by === me && s.day === todayKey());
  const add = async () => {
    await store.put("songs", newId(), { ...f, day: todayKey(), ts: Date.now() }, { notify: N(`🎵 ${myNameForPartner()} dedicated a song to you`, `${f.title} by ${f.artist}${f.why ? `: "${f.why}"` : ""}`, "/#us") });
    earn(`song_${todayKey()}_${me}`, 5, "Song of the day");
    setF({ title: "", artist: "", why: "", link: "" });
  };
  const hues = ["#FFD3DC", "#D6E6FF", "#FFE7B8", "#C9F1E2", "#E6DAFF"];
  return (
    <Sheet open={open} onClose={onClose} full title="Song of the day">
      {!today && (<div className="card" style={{ marginBottom: 16 }}>
        <div className="eyebrow">Dedicate today's song</div>
        <div className="col" style={{ marginTop: 10 }}>
          <input className="field" placeholder="Song title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
          <input className="field" placeholder="Artist" value={f.artist} onChange={(e) => setF({ ...f, artist: e.target.value })} />
          <input className="field" placeholder="Why this one? (optional)" value={f.why} onChange={(e) => setF({ ...f, why: e.target.value })} />
          <input className="field" placeholder="Spotify / Apple Music / YouTube link (optional)" value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} />
          <button className="btn" disabled={!f.title.trim() || !f.artist.trim()} onClick={add}>Dedicate 🎵</button>
        </div>
      </div>)}
      {songs.length === 0 && <Empty emoji="🎵" title="Your soundtrack starts here" />}
      {songs.map((s, i) => (
        <a key={s.id} className="song" href={s.link || undefined} target="_blank" rel="noreferrer" style={{ textDecoration: "none", color: "inherit" }}>
          <div className="art" style={{ background: hues[i % hues.length] }}>🎶</div>
          <div className="grow"><b>{s.title}</b><div className="tiny muted" style={{ fontWeight: 700 }}>{s.artist} · from {s.by === me ? "you" : P[s.by]?.name}</div>{s.why && <div className="tiny" style={{ marginTop: 3, fontStyle: "italic" }}>"{s.why}"</div>}</div>
          {s.link && <Icon name="playtri" size={20} fill="currentColor" stroke={0} />}
        </a>
      ))}
    </Sheet>
  );
}

/* ---------------- Bucket list ---------------- */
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
function MoodCal({ open, onClose }) {
  const { me, partnerId, my, partner } = useMe();
  const moods = useCol("moods");
  const days = Array.from({ length: 35 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 34 + i); return todayKey(d); });
  const c = (u, d) => MOODS.find((m) => m.k === moods[`${d}_${u}`]?.k)?.c || "transparent";
  return (
    <Sheet open={open} onClose={onClose} title="Mood calendar">
      <div className="row" style={{ marginBottom: 12, gap: 14 }}><span className="tiny" style={{ fontWeight: 700 }}>▲ Top: you</span><span className="tiny" style={{ fontWeight: 700 }}>▼ Bottom: {partner?.name}</span></div>
      <div className="cal">{days.map((d) => <div key={d}><span className="h"><i style={{ background: c(me, d) }} /><i style={{ background: c(partnerId, d) }} /></span><span style={{ position: "relative" }}>{Number(d.slice(-2))}</span></div>)}</div>
      <div className="row" style={{ flexWrap: "wrap", gap: 8, marginTop: 16 }}>{MOODS.map((m) => <span key={m.k} className="pill" style={{ background: m.c + "44", color: "var(--ink)" }}>{m.e} {m.l}</span>)}</div>
    </Sheet>
  );
}

function CoinLog({ open, onClose }) {
  const { me, partnerId, my, partner } = useMe();
  const { list, total } = useCoins();
  const P = { [me]: my, [partnerId]: partner };
  return (
    <Sheet open={open} onClose={onClose} full title={`Baby fund · ${total} coins`}>
      <div className="list">{[...list].reverse().slice(0, 60).map((c) => <div key={c.id} className="li"><Avatar p={P[c.by]} size={26} /><span className="grow" style={{ fontSize: 14 }}>{c.why}</span><span className="val" style={{ color: c.amt < 0 ? "#E5484D" : "#3FA37C", fontWeight: 700 }}>{c.amt > 0 ? "+" : ""}{c.amt}</span></div>)}</div>
    </Sheet>
  );
}
