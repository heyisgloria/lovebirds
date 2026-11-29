// Sunday letters: real paper, handwriting fonts, stickers, stamps and photos, then a customisable
// envelope with a wax seal. Your partner's letter opens on Sunday, and only once you've written yours.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { store, useMe, useCol, todayKey, sundayKey, isSunday, timeAgo, compressImage, uid as newId } from "../lib/store";
import { Icon, Sheet, toast, burst, haptic, Empty, Segmented } from "../ui";
import { earn, myNameForPartner, N, markActive } from "../lib/love";

export const PAPERS = [
  { k: "plain", l: "White", cls: "pp-plain" }, { k: "cream", l: "Cream", cls: "pp-cream" }, { k: "lined", l: "Lined", cls: "pp-lined" },
  { k: "grid", l: "Grid", cls: "pp-grid" }, { k: "pink", l: "Blush", cls: "pp-pink" }, { k: "kraft", l: "Kraft", cls: "pp-kraft" }, { k: "vintage", l: "Vintage", cls: "pp-vintage" },
];
export const FONTS = [
  { k: "caveat", l: "Caveat", f: "'Caveat', cursive", size: 26 }, { k: "kalam", l: "Kalam", f: "'Kalam', cursive", size: 19 },
  { k: "dancing", l: "Dancing", f: "'Dancing Script', cursive", size: 23 }, { k: "apple", l: "Homemade", f: "'Homemade Apple', cursive", size: 15 },
  { k: "playfair", l: "Playfair", f: "'Playfair Display', serif", size: 18, italic: true }, { k: "inter", l: "Clean", f: "Inter, sans-serif", size: 16 },
];
const INKS = ["#1F2A44", "#111111", "#B4233C", "#1E5AA8", "#2F6B3F", "#6B3FA0", "#8A5A2B"];
const LINE = 34; // px between baselines: text always sits on the line
const STICKERS = ["💖", "💌", "🌹", "🌸", "🦋", "✨", "🫶", "😘", "🥰", "🍓", "🌙", "⭐", "🧸", "🎀", "🌻", "💋", "🕊️", "🍒", "☕", "💍"];
export const STAMPS = [
  { k: "love", bg: "#F0506E", fg: "#fff", e: "💌", t: "LOVE" }, { k: "air", bg: "#2F6FDF", fg: "#fff", e: "✈️", t: "AIR MAIL" },
  { k: "xoxo", bg: "#FFD23F", fg: "#6B3A00", e: "💋", t: "XOXO" }, { k: "rose", bg: "#2F6B3F", fg: "#fff", e: "🌹", t: "FOREVER" },
  { k: "moon", bg: "#1E1B4B", fg: "#FDE68A", e: "🌙", t: "GOODNIGHT" }, { k: "lagos", bg: "#16A34A", fg: "#fff", e: "🌴", t: "LAGOS" },
  { k: "heart", bg: "#FCE7F3", fg: "#BE185D", e: "💗", t: "2026" }, { k: "bird", bg: "#FFF7ED", fg: "#C2410C", e: "🐦", t: "LOVEBIRDS" },
];
export const ENVELOPES = [
  { k: "classic", l: "Classic", body: "#F5EBDD", flap: "#EADCC7", ink: "#3A2A1A" }, { k: "kraft", l: "Kraft", body: "#C89B6D", flap: "#B98A5C", ink: "#2B1B0E" },
  { k: "blush", l: "Blush hearts", body: "#FBD3DD", flap: "#F7BCCB", ink: "#7A1F3A", pattern: "hearts" }, { k: "navy", l: "Navy & gold", body: "#1C2846", flap: "#152038", ink: "#E8C67A", border: "#E8C67A" },
  { k: "lavender", l: "Lavender", body: "#E4DAFB", flap: "#D5C6F7", ink: "#3D2A7A", pattern: "flowers" }, { k: "mint", l: "Mint dots", body: "#D6F3E6", flap: "#C2EBD8", ink: "#1E5A42", pattern: "dots" },
  { k: "airmail", l: "Airmail", body: "#FFFFFF", flap: "#F2F2F2", ink: "#1E3A8A", border: "air" }, { k: "luxe", l: "Black luxe", body: "#151515", flap: "#0C0C0C", ink: "#F3D7A0", border: "#C9A45C" },
];
const SEALS = ["#B4233C", "#7A1F3A", "#C9A45C", "#1E3A8A", "#2F6B3F", "#6B3FA0", "#111111"];

function perforated(w, h, r = 2.6, gap = 8) {
  // Rectangle whose edges are bitten by little half-circles, like a real postage stamp.
  const side = (x0, y0, x1, y1) => {
    const len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(2, Math.round(len / gap)), ux = (x1 - x0) / len, uy = (y1 - y0) / len;
    let out = "";
    for (let i = 0; i < n; i++) {
      const c = (i + 0.5) * (len / n);
      out += ` L${(x0 + ux * (c - r)).toFixed(2)} ${(y0 + uy * (c - r)).toFixed(2)} A${r} ${r} 0 0 0 ${(x0 + ux * (c + r)).toFixed(2)} ${(y0 + uy * (c + r)).toFixed(2)}`;
    }
    return out + ` L${x1} ${y1}`;
  };
  return "M0 0" + side(0, 0, w, 0) + side(w, 0, w, h) + side(w, h, 0, h) + side(0, h, 0, 0) + " Z";
}
export function Stamp({ k, size = 64 }) {
  const s = STAMPS.find((x) => x.k === k) || STAMPS[0];
  const w = 60, h = 74;
  return (
    <svg className="stamp-svg" width={size} height={size * (h / w)} viewBox={`-1 -1 ${w + 2} ${h + 2}`} aria-hidden="true">
      <path d={perforated(w, h)} fill="#FFFDF8" stroke="rgba(0,0,0,.12)" strokeWidth=".6" />
      <rect x="6" y="6" width={w - 12} height={h - 12} fill={s.bg} />
      <rect x="8" y="8" width={w - 16} height={h - 16} fill="none" stroke={s.fg} strokeOpacity=".45" strokeWidth=".8" />
      <text x={w / 2} y={h / 2 + 2} textAnchor="middle" fontSize="22">{s.e}</text>
      <text x={w / 2} y={h - 13} textAnchor="middle" fontSize={s.t.length > 7 ? 6 : 7.5} fontWeight="700" fontFamily="Poppins, sans-serif" fill={s.fg} letterSpacing=".5">{s.t}</text>
    </svg>
  );
}

/* ---------- Draggable / pinchable decorations ---------- */
function useTransform(items, setItems, boxRef, enabled = true) {
  const g = useRef(null);
  const [sel, setSel] = useState(null);
  const upd = (id, patch) => setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const down = (e, it) => {
    if (!enabled) return;
    e.stopPropagation(); setSel(it.id);
    const cur = g.current && g.current.id === it.id ? g.current : { id: it.id, pts: new Map() };
    cur.pts.set(e.pointerId, [e.clientX, e.clientY]);
    cur.start = { it: { ...it }, pts: new Map(cur.pts) };
    g.current = cur; e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e) => {
    const c = g.current; if (!c || !c.pts.has(e.pointerId)) return;
    c.pts.set(e.pointerId, [e.clientX, e.clientY]);
    const w = boxRef.current.getBoundingClientRect().width;
    const ids = [...c.pts.keys()];
    if (ids.length === 1) { const [sx, sy] = c.start.pts.get(ids[0]); const [x, y] = c.pts.get(ids[0]); upd(c.id, { x: c.start.it.x + (x - sx) / w, y: c.start.it.y + (y - sy) / w }); }
    else { const [a0, b0] = [...c.start.pts.values()], a1 = c.pts.get(ids[0]), b1 = c.pts.get(ids[1]); if (!a0 || !b0) return;
      const d0 = Math.hypot(b0[0] - a0[0], b0[1] - a0[1]), d1 = Math.hypot(b1[0] - a1[0], b1[1] - a1[1]);
      upd(c.id, { s: Math.max(0.3, Math.min(4, c.start.it.s * d1 / d0)), r: c.start.it.r + (Math.atan2(b1[1] - a1[1], b1[0] - a1[0]) - Math.atan2(b0[1] - a0[1], b0[0] - a0[0])) * 57.3 }); }
  };
  const up = (e) => { const c = g.current; if (!c) return; c.pts.delete(e.pointerId); if (!c.pts.size) g.current = null; else c.start = { it: { ...items.find((x) => x.id === c.id) }, pts: new Map(c.pts) }; };
  return { sel, setSel, down, move, up, upd };
}

function Deco({ it, w, onDown, onMove, onUp, sel }) {
  const st = { left: it.x * w, top: it.y * w, transform: `translate(-50%,-50%) rotate(${it.r}deg) scale(${it.s})` };
  return (
    <div className={"deco" + (sel ? " sel" : "")} style={st} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
      {it.type === "emoji" && <span style={{ fontSize: 44 }}>{it.v}</span>}
      {it.type === "stamp" && <Stamp k={it.v} size={64} />}
      {it.type === "photo" && <div className="polaroid"><img src={it.v} alt="" /><span>{it.cap || ""}</span></div>}
      {it.type === "word" && <span className="deco-word">{it.v}</span>}
    </div>
  );
}

/* ---------- Paper (used by writer and reader) ---------- */
export function Paper({ letter, editable, text, setText, items, setItems, signer }) {
  const box = useRef();
  const [w, setW] = useState(340);
  useEffect(() => { const ro = new ResizeObserver(([e]) => setW(e.contentRect.width)); if (box.current) ro.observe(box.current); return () => ro.disconnect(); }, []);
  const font = FONTS.find((f) => f.k === letter.font) || FONTS[0];
  const paper = PAPERS.find((p) => p.k === letter.paper) || PAPERS[0];
  const tf = useTransform(items, setItems || (() => {}), box, editable);
  const ta = useRef();
  useEffect(() => { if (ta.current) { ta.current.style.height = "auto"; ta.current.style.height = Math.max(ta.current.scrollHeight, LINE * 14) + "px"; } }, [text, font.k]);
  const style = { fontFamily: font.f, fontSize: font.size, fontStyle: font.italic ? "italic" : "normal", color: letter.ink || INKS[0], lineHeight: LINE + "px", "--line": LINE + "px" };
  return (
    <div className={"paper " + paper.cls} ref={box} onPointerDown={() => tf.setSel(null)}>
      {editable
        ? <textarea ref={ta} className="paper-text" style={style} value={text} onChange={(e) => setText(e.target.value)} placeholder={"My love,\n\nThis week…"} />
        : <div className="paper-text" style={style}>{letter.text}{signer && <div className="paper-sig" style={{ fontFamily: font.f }}>{signer}</div>}</div>}
      {items.map((it) => <Deco key={it.id} it={it} w={w} sel={editable && tf.sel === it.id} onDown={(e) => tf.down(e, it)} onMove={tf.move} onUp={tf.up} />)}
      {editable && tf.sel && (
        <div className="deco-bar">
          <button onClick={() => tf.upd(tf.sel, { s: Math.min(4, (items.find((x) => x.id === tf.sel)?.s || 1) * 1.2) })}>＋</button>
          <button onClick={() => tf.upd(tf.sel, { s: Math.max(0.3, (items.find((x) => x.id === tf.sel)?.s || 1) / 1.2) })}>－</button>
          <button onClick={() => tf.upd(tf.sel, { r: (items.find((x) => x.id === tf.sel)?.r || 0) + 15 })}>⟳</button>
          <button onClick={() => { setItems((xs) => xs.filter((x) => x.id !== tf.sel)); tf.setSel(null); }}>🗑</button>
        </div>
      )}
    </div>
  );
}

/* ---------- Envelope ---------- */
export function Envelope({ env = {}, open, onOpen, locked, small, children, editable, setEnv }) {
  const t = ENVELOPES.find((e) => e.k === env.tpl) || ENVELOPES[0];
  const box = useRef();
  const [w, setW] = useState(320);
  useEffect(() => { const ro = new ResizeObserver(([e]) => setW(e.contentRect.width)); if (box.current) ro.observe(box.current); return () => ro.disconnect(); }, []);
  const items = env.items || [];
  const setItems = (fn) => setEnv?.({ ...env, items: typeof fn === "function" ? fn(items) : fn });
  const tf = useTransform(items, setItems, box, editable);
  return (
    <div className={"envelope" + (open ? " open" : "") + (small ? " small" : "")} ref={box} style={{ "--eb": t.body, "--ef": t.flap, "--ei": t.ink, "--eborder": t.border && t.border !== "air" ? t.border : "transparent" }} onClick={() => !editable && onOpen?.()} onPointerDown={() => tf.setSel(null)}>
      <div className={"env-back" + (t.pattern ? " pat-" + t.pattern : "") + (t.border === "air" ? " air" : "")} />
      {children && <div className="env-letter">{children}</div>}
      <div className={"env-front" + (t.pattern ? " pat-" + t.pattern : "") + (t.border === "air" ? " air" : "")}>
        <div className="env-to"><small>To</small>{env.to || "My love"}</div>
        <div className="env-from"><small>From</small>{env.from || ""}</div>
        <div className="env-stamp"><Stamp k={env.stamp || "love"} size={small ? 38 : 56} /></div>
        {env.note && <div className="env-note">{env.note}</div>}
        {items.map((it) => <Deco key={it.id} it={it} w={w} sel={editable && tf.sel === it.id} onDown={(e) => tf.down(e, it)} onMove={tf.move} onUp={tf.up} />)}
      </div>
      <div className="env-flap" />
      <div className="env-seal" style={{ "--seal": env.seal || SEALS[0] }}>{locked ? <Icon name="lock" size={small ? 14 : 20} /> : env.sealMark || "♥"}</div>
    </div>
  );
}

/* ---------- Writer: write → decorate → envelope → seal ---------- */
export function LetterWriter({ onClose, existing }) {
  const { me, my, partner } = useMe();
  const wk = sundayKey();
  const draftKey = "lb_letter_draft2";
  const initial = existing || (() => { try { return JSON.parse(localStorage.getItem(draftKey)) || null; } catch { return null; } })() || {};
  const [step, setStep] = useState("write");
  const [text, setText] = useState(initial.text || "");
  const [style, setStyle] = useState({ paper: initial.paper || "plain", font: initial.font || "caveat", ink: initial.ink || INKS[0] });
  const [items, setItems] = useState(initial.items || []);
  const [env, setEnv] = useState(initial.envelope || { tpl: "classic", to: partner?.name || "My love", from: my.name, stamp: "love", seal: SEALS[0], sealMark: (my.name || "♥")[0].toUpperCase(), items: [] });
  const [panel, setPanel] = useState(null);
  const [busy, setBusy] = useState(false);
  const photo = useRef();
  useEffect(() => { try { localStorage.setItem(draftKey, JSON.stringify({ text, ...style, items, envelope: env })); } catch {} }, [text, style, items, env]);
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const addItem = (type, v, extra = {}) => { setItems((xs) => [...xs, { id: newId(), type, v, x: 0.3 + Math.random() * 0.4, y: 0.3 + xs.length * 0.12, s: 1, r: Math.round(Math.random() * 16 - 8), ...extra }]); setPanel(null); haptic(10); };
  const addEnvItem = (type, v) => { setEnv((e) => ({ ...e, items: [...(e.items || []), { id: newId(), type, v, x: 0.25 + Math.random() * 0.5, y: 0.15 + Math.random() * 0.3, s: 0.8, r: Math.round(Math.random() * 20 - 10) }] })); haptic(10); };
  const addPhoto = async (e) => {
    const f = e.target.files?.[0]; if (!f) return; e.target.value = "";
    toast("Adding your photo…", "📷");
    const url = await store.upload(await compressImage(f, 700, 0.85));
    addItem("photo", url, { s: 0.9 });
  };
  const send = async () => {
    setBusy(true);
    const sun = isSunday();
    await store.put("letters", `${wk}_${me}`, { week: wk, text: text.trim(), ...style, items, envelope: env, ts: Date.now() }, {
      notify: sun ? N(`💌 ${myNameForPartner()}'s Sunday letter arrived`, "It's sealed with love. Write yours to open it 🔒", "/#us") : N(`✍️ ${myNameForPartner()} sealed your Sunday letter`, "It opens on Sunday. No peeking 💌", "/#us"),
    });
    try { localStorage.removeItem(draftKey); } catch {}
    earn(`letter_${wk}_${me}`, 25, "Wrote a Sunday letter");
    markActive(); burst("hearts"); setBusy(false); onClose(true);
  };

  return (
    <div className="lw">
      <div className="lw-head">
        <button className="icon-btn soft" onClick={() => (step === "write" ? onClose(false) : setStep("write"))} aria-label="Back"><Icon name={step === "write" ? "close" : "back"} size={18} /></button>
        <div className="grow center"><b>{step === "write" ? "Your Sunday letter" : "Put it in an envelope"}</b><div className="tiny muted">{step === "write" ? `${words} words${words < 150 ? " · aim for 150+" : " ✨"}` : "Choose, decorate, seal"}</div></div>
        {step === "write" ? <button className="btn xs" disabled={words < 20} onClick={() => setStep("envelope")}>Next</button> : <button className="btn xs" disabled={busy} onClick={send}>{busy ? "…" : "Seal 💋"}</button>}
      </div>

      {step === "write" ? (<>
        <div className="lw-body">
          <Paper letter={style} editable text={text} setText={setText} items={items} setItems={setItems} />
          {words < 20 && <p className="center tiny muted" style={{ margin: "10px 0", fontWeight: 600 }}>A Sunday letter needs at least 20 words 😌</p>}
        </div>
        <div className="lw-tools">
          {[["paper", "📄", "Paper"], ["font", "✒️", "Font"], ["ink", "🖋️", "Ink"], ["stickers", "💖", "Stickers"], ["stamps", "📮", "Stamps"]].map(([k, e, l]) => <button key={k} className={panel === k ? "on" : ""} onClick={() => setPanel(panel === k ? null : k)}><span>{e}</span>{l}</button>)}
          <button onClick={() => photo.current.click()}><span>📷</span>Photo</button>
          <input ref={photo} type="file" accept="image/*" hidden onChange={addPhoto} />
        </div>
        {panel && (
          <div className="lw-panel">
            {panel === "paper" && <div className="lw-row">{PAPERS.map((p) => <button key={p.k} className={"lw-swatch paper " + p.cls + (style.paper === p.k ? " on" : "")} onClick={() => setStyle({ ...style, paper: p.k })}><span>{p.l}</span></button>)}</div>}
            {panel === "font" && <div className="lw-row">{FONTS.map((f) => <button key={f.k} className={"chip" + (style.font === f.k ? " on" : "")} style={{ fontFamily: f.f, fontStyle: f.italic ? "italic" : "normal", fontSize: 16 }} onClick={() => setStyle({ ...style, font: f.k })}>{f.l}</button>)}</div>}
            {panel === "ink" && <div className="lw-row">{INKS.map((c) => <button key={c} className={"swatch" + (style.ink === c ? " on" : "")} style={{ background: c }} onClick={() => setStyle({ ...style, ink: c })} />)}</div>}
            {panel === "stickers" && (<>
              <div className="lw-row wrap">{STICKERS.map((s) => <button key={s} className="lw-emoji" onClick={() => addItem("emoji", s)}>{s}</button>)}</div>
              <div className="lw-row wrap" style={{ marginTop: 8 }}>{["I love you", "Forever yours", "XOXO", "Miss you", "Mine 💍", "Soon ✈️"].map((t) => <button key={t} className="chip" onClick={() => addItem("word", t)}>{t}</button>)}</div>
            </>)}
            {panel === "stamps" && <div className="lw-row">{STAMPS.map((s) => <button key={s.k} onClick={() => addItem("stamp", s.k, { s: 0.9 })}><Stamp k={s.k} size={48} /></button>)}</div>}
            <p className="tiny muted center" style={{ marginTop: 8, fontWeight: 600 }}>Drag to move · pinch or use ＋ － ⟳ to resize and turn</p>
          </div>
        )}
      </>) : (
        <div className="lw-body">
          <Envelope env={env} editable setEnv={setEnv} />
          <div className="lw-section">
            <div className="eyebrow">Envelope</div>
            <div className="lw-row">{ENVELOPES.map((e) => <button key={e.k} className={"env-pick" + (env.tpl === e.k ? " on" : "")} onClick={() => setEnv({ ...env, tpl: e.k })}><Envelope env={{ ...env, tpl: e.k, items: [] }} small /><span>{e.l}</span></button>)}</div>
          </div>
          <div className="lw-section">
            <div className="eyebrow">Writing on the front</div>
            <div className="grid2" style={{ marginTop: 8 }}>
              <input className="field" value={env.to} onChange={(e) => setEnv({ ...env, to: e.target.value })} placeholder="To" maxLength={28} />
              <input className="field" value={env.from} onChange={(e) => setEnv({ ...env, from: e.target.value })} placeholder="From" maxLength={28} />
            </div>
            <input className="field" style={{ marginTop: 10 }} value={env.note || ""} onChange={(e) => setEnv({ ...env, note: e.target.value })} placeholder='Little note, e.g. "Open with a cup of tea ☕"' maxLength={50} />
          </div>
          <div className="lw-section">
            <div className="eyebrow">Stamp</div>
            <div className="lw-row">{STAMPS.map((s) => <button key={s.k} className={"stamp-pick" + (env.stamp === s.k ? " on" : "")} onClick={() => setEnv({ ...env, stamp: s.k })}><Stamp k={s.k} size={44} /></button>)}</div>
          </div>
          <div className="lw-section">
            <div className="eyebrow">Wax seal</div>
            <div className="row" style={{ gap: 10, marginTop: 8, flexWrap: "wrap" }}>
              {SEALS.map((c) => <button key={c} className={"swatch" + (env.seal === c ? " on" : "")} style={{ background: c }} onClick={() => setEnv({ ...env, seal: c })} />)}
              <input className="field" style={{ width: 70, textAlign: "center" }} value={env.sealMark || ""} maxLength={2} onChange={(e) => setEnv({ ...env, sealMark: e.target.value })} placeholder="♥" />
            </div>
          </div>
          <div className="lw-section">
            <div className="eyebrow">Stickers on the envelope</div>
            <div className="lw-row wrap" style={{ marginTop: 8 }}>{STICKERS.map((s) => <button key={s} className="lw-emoji" onClick={() => addEnvItem("emoji", s)}>{s}</button>)}</div>
          </div>
          <button className="btn" style={{ margin: "16px 0 30px" }} disabled={busy} onClick={send}>{busy ? "Sealing…" : "Seal it with a kiss 💋"}</button>
        </div>
      )}
    </div>
  );
}

/* ---------- Reader: envelope opens, letter slides out ---------- */
export function LetterReader({ letter, signer, onClose }) {
  const [open, setOpen] = useState(false);
  const [show, setShow] = useState(false);
  useEffect(() => { if (open) { const t = setTimeout(() => setShow(true), 900); return () => clearTimeout(t); } }, [open]);
  return (
    <div className="lr">
      <button className="icon-btn soft lr-close" onClick={onClose} aria-label="Close"><Icon name="close" size={18} /></button>
      {!show ? (
        <div className="lr-env">
          <Envelope env={letter.envelope} open={open} onOpen={() => { haptic(30); setOpen(true); }} />
          {!open && <p className="center" style={{ marginTop: 18, fontWeight: 600 }}>Tap the seal to open 💌</p>}
        </div>
      ) : (
        <div className="lr-letter"><Paper letter={letter} items={letter.items || []} signer={`— ${signer}`} /></div>
      )}
    </div>
  );
}

/* ---------- The Sunday letters screen ---------- */
export default function Letters({ open, onClose }) {
  const { me, partnerId, my, partner } = useMe();
  const letters = useCol("letters");
  const wk = sundayKey();
  const today = todayKey();
  const mine = letters[`${wk}_${me}`];
  const [writing, setWriting] = useState(false);
  const [reading, setReading] = useState(null);
  const weeks = useMemo(() => {
    const w = {};
    Object.values(letters).forEach((l) => { (w[l.week] = w[l.week] || {})[l.by] = l; });
    return Object.entries(w).sort((a, b) => b[0].localeCompare(a[0]));
  }, [letters]);
  const lockReason = (l) => {
    if (l.by === me) return null;
    if (today < l.week) return `Opens on Sunday ${new Date(l.week + "T12:00").toLocaleDateString([], { month: "short", day: "numeric" })}`;
    if (!letters[`${l.week}_${me}`]) return `${partner?.name} has written your Sunday letter and it's ready for you, but you haven't written yours. Write yours to open it ✍️`;
    return null;
  };
  return (
    <Sheet open={open} onClose={onClose} full title="Sunday letters">
      <div className="letter-hero">
        <span className="env">✍️</span>
        <div className="eyebrow">This week · Sunday {new Date(wk + "T12:00").toLocaleDateString([], { month: "short", day: "numeric" })}</div>
        <h2 style={{ marginTop: 6 }}>{mine ? "Sealed with love 💗" : `Write ${partner?.name} something long`}</h2>
        <p className="tiny" style={{ fontWeight: 500, opacity: .75, margin: "8px 0 14px" }}>Letters open on Sunday. You can only open theirs once you've written yours.</p>
        <button className="btn" onClick={() => setWriting(true)}>{mine ? "Edit my letter" : "Start writing"}</button>
      </div>
      <div className="sec"><h2>Our letters</h2></div>
      {weeks.length === 0 && <Empty emoji="💌" title="No letters yet" text="Your first Sunday letter will live here forever." />}
      {weeks.map(([w, byU]) => (
        <div key={w} style={{ marginBottom: 16 }}>
          <div className="eyebrow" style={{ margin: "0 4px 8px" }}>{new Date(w + "T12:00").toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" })}</div>
          <div className="grid2">
            {[partnerId, me].map((u) => { const l = byU[u]; if (!l) return <div key={u} className="env-slot">{u === me ? "You haven't written this one" : `${partner?.name} hasn't written yet`}</div>;
              const reason = lockReason(l);
              return (
                <button key={u} className="env-tile" onClick={() => (reason ? toast(reason, "🔒") : setReading(l))}>
                  <Envelope env={l.envelope || {}} small locked={!!reason} />
                  <b>{u === me ? "From you" : `From ${partner?.name}`}</b>
                  <span>{reason ? (today < l.week ? "🔒 Opens Sunday" : "🔒 Write yours first") : `${(l.text || "").split(/\s+/).length} words · ${timeAgo(l.ts)} ago`}</span>
                </button>
              ); })}
          </div>
        </div>
      ))}
      {writing && <div className="lw-wrap"><LetterWriter existing={mine} onClose={() => setWriting(false)} /></div>}
      {reading && <div className="lw-wrap"><LetterReader letter={reading} signer={reading.by === me ? my.name : partner?.name} onClose={() => {
        if (reading.by !== me && !reading.readBy?.[me]) store.put("letters", reading.id, { readBy: { [me]: Date.now() } }, { merge: true, notify: N(`🥹 ${myNameForPartner()} opened your Sunday letter`, "And they're probably crying a little", "/#us") });
        setReading(null);
      }} /></div>}
    </Sheet>
  );
}
