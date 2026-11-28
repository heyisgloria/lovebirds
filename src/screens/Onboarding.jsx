import React, { useState } from "react";
import { store, useMe, DEMO } from "../lib/store";
import { Logo, Icon, toast, burst } from "../ui";
import { enablePush, pushState, isIOS, isStandalone } from "../lib/love";
import Tour from "./Tour";

const NICKS = ["Baby", "Babe", "My love", "Sweetheart", "Honey", "My King", "My Queen", "Bae", "Darling", "Sugar"];
const COLORS = ["#F0506E", "#FF7A59", "#E8A33D", "#3FA37C", "#3E86D6", "#8B6CF0", "#D14FA0", "#2B1E1A"];
const EMOJIS = ["🐦", "🦋", "🌸", "🌻", "🍓", "🐻", "🐱", "🦊", "🌙", "⭐", "🍒", "🫶"];

export default function Onboarding({ waiting }) {
  if (waiting) return <Waiting />;
  return <Flow />;
}

function Flow() {
  const [mode, setMode] = useState(null); // create | join
  const [step, setStep] = useState(0);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [members, setMembers] = useState(null);
  const [p, setP] = useState({ name: "", calls: "", crown: "Queen", color: "#F0506E", emoji: "🐦", theme: "dark", wall: 1, tz: Intl.DateTimeFormat().resolvedOptions().timeZone });
  const set = (k, v) => setP((x) => ({ ...x, [k]: v }));
  document.documentElement.style.setProperty("--accent", p.color);

  if (!mode) return <Tour onCreate={() => setMode("create")} onJoin={() => setMode("join")} />;

  const steps = [
    ...(mode === "join" ? ["code"] : []),
    "name", "calls", "crown", "look",
  ];
  const cur = steps[step];
  const next = async () => {
    if (cur === "code") {
      setBusy(true);
      try { const r = await store.peek(code.trim()); setBusy(false); if (r.full) return setMembers(r.members); }
      catch (e) { setBusy(false); return toast(e.message, "😕"); }
    }
    if (step < steps.length - 1) return setStep(step + 1);
    setBusy(true);
    try {
      if (mode === "create") await store.create(p);
      else await store.join(code.trim(), p);
      burst("hearts");
    } catch (e) { toast(e.message, "😕"); if (mode === "join") setStep(0); }
    setBusy(false);
  };
  if (members) return (
    <div className="ob fade-in">
      <div className="row" style={{ marginBottom: 14 }}><button className="icon-btn soft" onClick={() => setMembers(null)} aria-label="Back"><Icon name="back" size={18} /></button></div>
      <div className="ob-step">Welcome back</div>
      <h2>This nest is already set up. <em>Which one are you?</em></h2>
      <p className="sub">Tap your name to reconnect this phone. All your chats, photos and your baby are still there.</p>
      <div className="col" style={{ marginTop: 22 }}>
        {members.map((m) => (
          <button key={m.uid} className="env-card" disabled={busy} onClick={async () => { setBusy(true); try { await store.rejoin(code.trim(), m.uid); burst("hearts"); } catch (e) { toast(e.message, "😕"); } setBusy(false); }}>
            <div className="avatar" style={{ width: 48, height: 48, fontSize: 22, "--av": m.color || "#F0506E" }}><span>{m.emoji || (m.name || "?")[0]}</span></div>
            <div className="grow"><b>I'm {m.name}</b></div>
            <Icon name="right" />
          </button>
        ))}
      </div>
    </div>
  );
  const can = { code: code.trim().length >= 6, name: p.name.trim().length > 0, calls: p.calls.trim().length > 0, crown: true, look: true }[cur];

  return (
    <div className="ob fade-in" key={cur}>
      <div className="row" style={{ marginBottom: 14 }}>
        <button className="icon-btn soft" onClick={() => (step ? setStep(step - 1) : setMode(null))} aria-label="Back"><Icon name="back" size={18} /></button>
        <div className="ob-progress grow" style={{ margin: 0 }}>{steps.map((_, i) => <i key={i} className={i <= step ? "on" : ""} />)}</div>
      </div>

      {cur === "code" && (<>
        <div className="ob-step">Join your love</div>
        <h2>Enter the <em>secret code</em></h2>
        <p className="sub">Your partner can find it on their screen after they start the nest.</p>
        <input className="field code-box" style={{ marginTop: 24, textTransform: "uppercase" }} maxLength={6} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="••••••" autoFocus />
      </>)}

      {cur === "name" && (<>
        <div className="ob-step">About you</div>
        <h2>First things first,<br /><em>what's your name?</em></h2>
        <p className="sub">This is how you'll show up in the app.</p>
        <input className="field" style={{ marginTop: 24, fontSize: 22, fontWeight: 700 }} value={p.name} onChange={(e) => set("name", e.target.value)} placeholder="Your name" autoFocus maxLength={24} />
      </>)}

      {cur === "calls" && (<>
        <div className="ob-step">The important part</div>
        <h2>What do you <em>call them?</em></h2>
        <p className="sub">We'll use it everywhere: "{p.calls || "Baby"} just posted 📸", "Have you checked on {p.calls || "Baby"}?"</p>
        <input className="field" style={{ marginTop: 22, fontSize: 20, fontWeight: 700 }} value={p.calls} onChange={(e) => set("calls", e.target.value)} placeholder="e.g. Baby, Chakia, My King…" maxLength={24} />
        <div className="row" style={{ flexWrap: "wrap", gap: 8, marginTop: 14 }}>
          {NICKS.map((n) => <button key={n} className={"chip" + (p.calls === n ? " acc" : "")} onClick={() => set("calls", n)}>{n}</button>)}
        </div>
      </>)}

      {cur === "crown" && (<>
        <div className="ob-step">Game night</div>
        <h2>When you win,<br />you shall be called…</h2>
        <p className="sub">The winner of every game gets crowned. Choose your title.</p>
        <div className="choice-grid" style={{ marginTop: 22 }}>
          {[["Queen", "👑"], ["King", "🤴"], ["Champ", "🏆"], ["Legend", "🌟"]].map(([k, e]) => (
            <button key={k} className={"choice" + (p.crown === k ? " on" : "")} onClick={() => set("crown", k)}><span>{e}</span>{k} {p.name}</button>
          ))}
        </div>
      </>)}

      {cur === "look" && (<>
        <div className="ob-step">Make it yours</div>
        <h2>Pick your <em>vibe</em></h2>
        <p className="sub">This is just your side. {mode === "join" ? "They" : "Your partner"} can pick their own.</p>
        <span className="label">Your colour</span>
        <div className="swatches">{COLORS.map((c) => <button key={c} className={"swatch" + (p.color === c ? " on" : "")} style={{ background: c }} onClick={() => set("color", c)} aria-label={c} />)}</div>
        <span className="label">Your little icon</span>
        <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
          {EMOJIS.map((e) => <button key={e} className={"chip" + (p.emoji === e ? " acc" : "")} style={{ fontSize: 20, width: 48, justifyContent: "center", padding: 0 }} onClick={() => set("emoji", e)}>{e}</button>)}
        </div>
        <div className="card" style={{ marginTop: 22, display: "flex", alignItems: "center", gap: 12 }}>
          <div className="avatar" style={{ width: 52, height: 52, fontSize: 24, "--av": p.color }}><span>{p.emoji}</span></div>
          <div className="grow"><b>{p.name}</b><div className="tiny muted">calls them "{p.calls}" · {p.crown} when winning</div></div>
        </div>
      </>)}

      <div className="ob-foot">
        <button className="btn" disabled={!can || busy} onClick={next}>{busy ? "One sec…" : step === steps.length - 1 ? (mode === "create" ? "Create our nest 🪺" : "Join the nest 🪺") : "Continue"}</button>
      </div>
    </div>
  );
}

function Waiting() {
  const { session, my } = useMe();
  const [ps, setPs] = useState(pushState());
  const share = async () => {
    const text = `Join me on Lovebirds 🐦💞 Our secret code is ${session.code}\n${location.href.split("#")[0]}`;
    try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); toast("Copied! Send it to them 💌", "📋"); } } catch {}
  };
  return (
    <div className="ob fade-in">
      <div className="ob-hero" style={{ justifyContent: "flex-start", paddingTop: 30 }}>
        <Logo size={84} animated />
        <h2 style={{ fontSize: 34 }}>Your nest is <em>ready</em>, {my.name}</h2>
        <p>Send this code to {my.calls}. The moment they join, your little world comes alive.</p>
        <div className="code-box" style={{ width: "100%", marginTop: 8 }}>{session.code}</div>
        <button className="btn ghost" onClick={share}><Icon name="share" size={18} /> Share the code</button>
        <div className="row muted tiny" style={{ gap: 8, marginTop: 6 }}><span className="turn-dot" /> Waiting for {my.calls} to join…</div>
      </div>
      <PushCard ps={ps} onDone={() => setPs(pushState())} />
      {DEMO && <p className="center tiny muted" style={{ marginTop: 10 }}>Demo: your partner will "join" in a moment ✨</p>}
    </div>
  );
}

export function PushCard({ ps, onDone, compact }) {
  if (ps === "granted" || ps === "demo") return null;
  if (ps === "needs-install" || (isIOS() && !isStandalone()))
    return (
      <div className="card" style={{ marginTop: 16 }}>
        <div className="eyebrow"><Icon name="bell" size={14} /> Get notifications on iPhone</div>
        <ol className="install-steps" style={{ marginTop: 8 }}>
          <li><span>Open this link in the <b>Safari app</b> itself. Links opened inside WhatsApp or Instagram can't be installed. Tap the compass icon or "Open in Safari" first.</span></li>
          <li><span>Tap Share <Icon name="share" size={16} style={{ verticalAlign: "-3px" }} /> in the bottom bar. On the newest iOS, tap ••• first, then Share.</span></li>
          <li><span>Swipe up on the share menu, scroll the list and tap "Add to Home Screen" (you may need "View More"), then Add</span></li>
          <li><span>Open Lovebirds from the new home screen icon, enter your code again, then tap "Turn on" for notifications</span></li>
        </ol>
      </div>
    );
  if (ps === "unsupported" || ps === "denied")
    return compact ? null : <div className="banner" style={{ marginTop: 16 }}>🔕 Notifications are blocked. Turn them on in your phone's Settings → Notifications.</div>;
  return (
    <div className="card tinted" style={{ marginTop: 16, display: "flex", gap: 12, alignItems: "center" }}>
      <div style={{ fontSize: 30 }}>🔔</div>
      <div className="grow"><b>Never miss a moment</b><div className="tiny muted">Know when they post, answer or need you</div></div>
      <button className="btn sm" onClick={async () => { await enablePush(); onDone?.(); }}>Turn on</button>
    </div>
  );
}
