// Instagram-style story creator: live camera + gallery, text stories, and an editor with
// text, stickers, drawing, poll and question stickers. The result is flattened to one image.
import React, { useEffect, useRef, useState } from "react";
import { store, uid as newId, todayKey } from "../lib/store";
import { Icon, Portal, toast, burst, haptic, Sheet } from "../ui";
import { earn, countToday, myNameForPartner, N, markActive } from "../lib/love";

const W = 1080, H = 1920;
const BGS = [
  "linear-gradient(160deg,#F0506E,#FF9A62)", "linear-gradient(160deg,#5B6CFF,#B06CFF)", "linear-gradient(160deg,#0F2027,#2C5364)",
  "linear-gradient(160deg,#11998E,#38EF7D)", "linear-gradient(160deg,#FC466B,#3F5EFB)", "linear-gradient(160deg,#F7971E,#FFD200)",
  "linear-gradient(160deg,#141414,#3A3A3A)", "linear-gradient(160deg,#FFDDE1,#EE9CA7)",
];
const BG_STOPS = [["#F0506E", "#FF9A62"], ["#5B6CFF", "#B06CFF"], ["#0F2027", "#2C5364"], ["#11998E", "#38EF7D"], ["#FC466B", "#3F5EFB"], ["#F7971E", "#FFD200"], ["#141414", "#3A3A3A"], ["#FFDDE1", "#EE9CA7"]];
const FONTS = [
  { k: "classic", l: "Classic", css: "700 1em Inter, sans-serif" },
  { k: "modern", l: "Modern", css: "700 1em Poppins, sans-serif" },
  { k: "strong", l: "STRONG", css: "800 1em Poppins, sans-serif", upper: true },
  { k: "type", l: "Typewriter", css: "600 1em 'Courier New', monospace" },
  { k: "hand", l: "Hand", css: "700 1em 'Caveat', cursive" },
];
const COLORS = ["#FFFFFF", "#111111", "#F0506E", "#FFD23F", "#22C55E", "#3B82F6", "#A855F7", "#FF8A3D"];
const STICKERS = ["😍", "🥺", "😂", "🔥", "💗", "🫶", "✨", "😘", "🍕", "☕", "🌙", "🌹", "🎉", "😴", "💪", "🍓", "🐣", "🧸", "💌", "🌈"];
const WORDS = ["MISS YOU", "GOOD MORNING", "GOODNIGHT", "THINKING OF U", "MINE 💍", "LOVE YOU", "CALL ME 📞", "HUNGRY 😩"];

export default function StoryCreator({ onClose, prompt }) {
  const [mode, setMode] = useState("camera"); // camera | text | edit
  const [img, setImg] = useState(null); // dataURL of the base image
  const [bg, setBg] = useState(0);
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);

  const startEdit = (src) => { setImg(src); setItems([]); setMode("edit"); };
  const startText = () => { setImg(null); setItems([{ id: newId(), type: "text", text: "", x: 0.5, y: 0.45, s: 1, r: 0, font: 1, color: "#FFFFFF", bgOn: false, editing: true }]); setMode("edit"); };

  return (
    <Portal>
      <div className="sc">
        {mode === "camera" && <Camera onShot={startEdit} onClose={() => onClose(false)} onText={startText} prompt={prompt} />}
        {mode === "edit" && <Editor img={img} bg={bg} setBg={setBg} items={items} setItems={setItems} busy={busy}
          onBack={() => setMode("camera")} onShare={async (canvasBlob, extras) => {
            setBusy(true);
            try {
              const url = await store.upload(canvasBlob);
              const id = newId();
              await store.put("posts", id, { media: url, ts: Date.now(), prompt: prompt || null, caption: extras.caption || "", poll: extras.poll || null, ask: extras.ask || null }, { notify: N(`📸 ${myNameForPartner()} just posted a new story`, extras.caption || (extras.poll ? `Poll: ${extras.poll.q}` : "Tap to see what they're up to 👀"), "/#home") });
              if (countToday("story_") < 3) earn(`story_${Date.now()}_${todayKey()}`, 5, "Shared your day");
              markActive(); burst("hearts"); onClose(true);
            } catch (e) { toast(e.message || "Upload failed", "😕"); }
            setBusy(false);
          }} />}
      </div>
    </Portal>
  );
}

/* ---------------- Camera ---------------- */
function Camera({ onShot, onClose, onText, prompt }) {
  const video = useRef(), lib = useRef();
  const [facing, setFacing] = useState("environment");
  const [err, setErr] = useState(null);
  const [torch, setTorch] = useState(false);
  const stream = useRef();
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        stream.current?.getTracks().forEach((t) => t.stop());
        const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false });
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stream.current = s; video.current.srcObject = s; await video.current.play().catch(() => {}); setErr(null);
      } catch { setErr("Camera not available. You can still pick a photo from your gallery."); }
    })();
    return () => { cancelled = true; };
  }, [facing]);
  useEffect(() => () => stream.current?.getTracks().forEach((t) => t.stop()), []);
  const shoot = () => {
    const v = video.current; if (!v?.videoWidth) return;
    haptic(30);
    const c = document.createElement("canvas"); c.width = v.videoWidth; c.height = v.videoHeight;
    const x = c.getContext("2d");
    if (facing === "user") { x.translate(c.width, 0); x.scale(-1, 1); }
    x.drawImage(v, 0, 0);
    stream.current?.getTracks().forEach((t) => t.stop());
    onShot(c.toDataURL("image/jpeg", 0.92));
  };
  const pick = (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    const r = new FileReader(); r.onload = () => { stream.current?.getTracks().forEach((t) => t.stop()); onShot(r.result); }; r.readAsDataURL(f);
  };
  const toggleTorch = async () => {
    const t = stream.current?.getVideoTracks()[0];
    try { await t.applyConstraints({ advanced: [{ torch: !torch }] }); setTorch(!torch); } catch { toast("Flash isn't available on this camera"); }
  };
  return (
    <div className="cam">
      <video ref={video} playsInline muted className={facing === "user" ? "mirror" : ""} />
      {err && <div className="cam-err">📷<p>{err}</p></div>}
      <div className="cam-top">
        <button className="vb" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        {prompt && <span className="cam-prompt">🎯 {prompt}</span>}
        <button className="vb" onClick={toggleTorch} aria-label="Flash">{torch ? "⚡" : "🔦"}</button>
      </div>
      <div className="cam-bottom">
        <button className="cam-gallery" onClick={() => lib.current.click()} aria-label="Gallery"><Icon name="image" size={24} /></button>
        <button className="shutter" onClick={shoot} disabled={!!err} aria-label="Take photo"><i /></button>
        <button className="vb" onClick={() => setFacing(facing === "user" ? "environment" : "user")} aria-label="Flip camera" style={{ fontSize: 24 }}>🔄</button>
      </div>
      <div className="cam-modes">
        <button onClick={onText}>Aa Text</button>
        <button className="on">Camera</button>
        <button onClick={() => lib.current.click()}>Gallery</button>
      </div>
      <input ref={lib} type="file" accept="image/*" hidden onChange={pick} />
    </div>
  );
}

/* ---------------- Editor ---------------- */
function Editor({ img, bg, setBg, items, setItems, onBack, onShare, busy }) {
  const stage = useRef(), drawC = useRef();
  const [sel, setSel] = useState(null);
  const [tool, setTool] = useState(null); // null | draw | stickers
  const [pen, setPen] = useState({ color: "#FFFFFF", size: 14 });
  const [caption, setCaption] = useState("");
  const [trashHot, setTrashHot] = useState(false);
  const [dragging, setDragging] = useState(false);
  const strokes = useRef([]);
  const editing = items.find((i) => i.editing);

  const upd = (id, patch) => setItems((xs) => xs.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const add = (it) => { const n = { id: newId(), x: 0.5, y: 0.42, s: 1, r: 0, ...it }; setItems((xs) => [...xs.map((x) => ({ ...x, editing: false })), n]); setSel(n.id); setTool(null); };

  // Drawing layer
  useEffect(() => {
    const c = drawC.current; if (!c) return;
    c.width = W; c.height = H;
  }, []);
  const drawPos = (e) => { const r = drawC.current.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; };
  const drawing = useRef(false);
  const dDown = (e) => { if (tool !== "draw") return; drawing.current = true; const p = drawPos(e); strokes.current.push({ ...pen, pts: [p] }); drawC.current.setPointerCapture(e.pointerId); };
  const dMove = (e) => {
    if (!drawing.current) return;
    const st = strokes.current[strokes.current.length - 1]; const p = drawPos(e); st.pts.push(p);
    const x = drawC.current.getContext("2d"); const a = st.pts[st.pts.length - 2];
    x.strokeStyle = st.color; x.lineWidth = st.size; x.lineCap = "round"; x.lineJoin = "round"; x.beginPath(); x.moveTo(...a); x.lineTo(...p); x.stroke();
  };
  const undo = () => {
    strokes.current.pop();
    const x = drawC.current.getContext("2d"); x.clearRect(0, 0, W, H);
    for (const st of strokes.current) { x.strokeStyle = st.color; x.lineWidth = st.size; x.lineCap = "round"; x.lineJoin = "round"; x.beginPath(); st.pts.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p))); x.stroke(); }
  };

  // Drag / pinch / rotate elements
  const gesture = useRef(null);
  const onItemDown = (e, it) => {
    if (tool === "draw") return;
    e.stopPropagation(); setSel(it.id);
    const g = gesture.current || { id: it.id, pts: new Map(), start: null };
    g.id = it.id; g.pts.set(e.pointerId, [e.clientX, e.clientY]);
    g.start = { it: { ...it }, pts: new Map(g.pts) };
    gesture.current = g; e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onItemMove = (e) => {
    const g = gesture.current; if (!g || !g.pts.has(e.pointerId)) return;
    g.pts.set(e.pointerId, [e.clientX, e.clientY]);
    const r = stage.current.getBoundingClientRect();
    const st = g.start; const ids = [...g.pts.keys()];
    if (ids.length === 1) {
      const [sx, sy] = st.pts.get(ids[0]) || g.pts.get(ids[0]); const [cx, cy] = g.pts.get(ids[0]);
      const nx = st.it.x + (cx - sx) / r.width, ny = st.it.y + (cy - sy) / r.height;
      upd(g.id, { x: nx, y: ny }); setDragging(true); setTrashHot(ny > 0.86 && Math.abs(nx - 0.5) < 0.15);
    } else if (ids.length >= 2 && st.pts.size >= 2) {
      const [a0, b0] = [...st.pts.values()], [a1, b1] = [g.pts.get(ids[0]), g.pts.get(ids[1])];
      const d0 = Math.hypot(b0[0] - a0[0], b0[1] - a0[1]), d1 = Math.hypot(b1[0] - a1[0], b1[1] - a1[1]);
      const ang0 = Math.atan2(b0[1] - a0[1], b0[0] - a0[0]), ang1 = Math.atan2(b1[1] - a1[1], b1[0] - a1[0]);
      upd(g.id, { s: Math.max(0.3, Math.min(5, st.it.s * (d1 / d0))), r: st.it.r + (ang1 - ang0) * 180 / Math.PI });
    }
  };
  const onItemUp = (e) => {
    const g = gesture.current; if (!g) return;
    g.pts.delete(e.pointerId);
    if (trashHot) { setItems((xs) => xs.filter((x) => x.id !== g.id)); setSel(null); haptic(20); }
    setTrashHot(false); setDragging(false);
    if (!g.pts.size) gesture.current = null; else g.start = { it: { ...items.find((x) => x.id === g.id) }, pts: new Map(g.pts) };
  };
  const selItem = items.find((x) => x.id === sel);

  const share = async () => {
    const blob = await flatten({ img, bg, items, drawLayer: drawC.current });
    const poll = items.find((x) => x.type === "poll");
    const ask = items.find((x) => x.type === "ask");
    await onShare(blob, { caption: caption.trim(), poll: poll && { q: poll.q, a: poll.a, x: poll.x, y: poll.y, s: poll.s, r: poll.r }, ask: ask && { q: ask.q, x: ask.x, y: ask.y, s: ask.s, r: ask.r } });
  };

  return (
    <div className="ed">
      <div className="ed-stage" ref={stage} style={{ background: img ? "#000" : BGS[bg] }} onPointerDown={() => { setSel(null); setItems((xs) => xs.map((x) => ({ ...x, editing: false })).filter((x) => x.type !== "text" || x.text.trim())); }}>
        {img && <img src={img} alt="" className="ed-img" />}
        <canvas ref={drawC} className={"ed-draw" + (tool === "draw" ? " on" : "")} onPointerDown={dDown} onPointerMove={dMove} onPointerUp={() => (drawing.current = false)} />
        {items.map((it) => (
          <div key={it.id} className={"ed-item" + (sel === it.id ? " sel" : "") + (trashHot && sel === it.id ? " trash" : "")} style={{ left: it.x * 100 + "%", top: it.y * 100 + "%", transform: `translate(-50%,-50%) rotate(${it.r}deg) scale(${it.s})` }}
            onPointerDown={(e) => onItemDown(e, it)} onPointerMove={onItemMove} onPointerUp={onItemUp} onPointerCancel={onItemUp}
            onDoubleClick={() => it.type === "text" && upd(it.id, { editing: true })}>
            <ItemView it={it} onText={(t) => upd(it.id, { text: t })} onDone={() => upd(it.id, { editing: false })} />
          </div>
        ))}
        {dragging && <div className={"ed-trash" + (trashHot ? " hot" : "")}><Icon name="trash" /></div>}
      </div>

      {/* Top tools */}
      <div className="ed-top">
        <button className="vb" onClick={onBack} aria-label="Back"><Icon name="back" /></button>
        <div className="grow" />
        {!img && <button className="ed-tool" onClick={() => setBg((bg + 1) % BGS.length)} aria-label="Background" style={{ background: BGS[(bg + 1) % BGS.length] }} />}
        <button className="ed-tool" onClick={() => add({ type: "text", text: "", font: 1, color: "#FFFFFF", bgOn: false, editing: true })} aria-label="Add text">Aa</button>
        <button className="ed-tool" onClick={() => setTool(tool === "stickers" ? null : "stickers")} aria-label="Stickers">😊</button>
        <button className={"ed-tool" + (tool === "draw" ? " on" : "")} onClick={() => setTool(tool === "draw" ? null : "draw")} aria-label="Draw">✏️</button>
      </div>

      {/* Context controls */}
      {tool === "draw" && (
        <div className="ed-ctx">
          <div className="ed-colors">{COLORS.map((c) => <button key={c} className={pen.color === c ? "on" : ""} style={{ background: c }} onClick={() => setPen({ ...pen, color: c })} />)}</div>
          <input type="range" min="6" max="40" value={pen.size} onChange={(e) => setPen({ ...pen, size: +e.target.value })} />
          <button className="btn xs plain" onClick={undo}>Undo</button>
          <button className="btn xs" onClick={() => setTool(null)}>Done</button>
        </div>
      )}
      {selItem?.type === "text" && tool !== "draw" && (
        <div className="ed-ctx">
          <div className="ed-colors">{COLORS.map((c) => <button key={c} className={selItem.color === c ? "on" : ""} style={{ background: c }} onClick={() => upd(selItem.id, { color: c })} />)}</div>
          <button className="btn xs plain" onClick={() => upd(selItem.id, { font: (selItem.font + 1) % FONTS.length })}>{FONTS[selItem.font].l}</button>
          <button className="btn xs plain" onClick={() => upd(selItem.id, { bgOn: !selItem.bgOn })}>{selItem.bgOn ? "▣ Box" : "☐ Box"}</button>
          <button className="btn xs plain" onClick={() => upd(selItem.id, { editing: true })}>Edit</button>
        </div>
      )}

      {/* Bottom */}
      <div className="ed-bottom">
        <input className="ed-caption" placeholder="Add a caption…" value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={120} />
        <button className="btn sm" disabled={busy || (!img && !items.some((i) => (i.type === "text" ? i.text.trim() : true)))} onClick={share}>{busy ? "Posting…" : <>Your story <Icon name="send" size={16} /></>}</button>
      </div>

      <Sheet open={tool === "stickers"} onClose={() => setTool(null)} title="Stickers">
        <div className="eyebrow" style={{ marginBottom: 8 }}>Interactive</div>
        <div className="row" style={{ gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
          <button className="chip" onClick={() => add({ type: "poll", q: "Pick one 👇", a: ["Yes 😍", "No 🙈"] })}>📊 Poll</button>
          <button className="chip" onClick={() => add({ type: "ask", q: "Ask me anything 💭" })}>💬 Question</button>
          <button className="chip" onClick={() => add({ type: "time", text: new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) })}>🕐 Time</button>
          <button className="chip" onClick={() => add({ type: "word", text: new Date().toLocaleDateString([], { weekday: "long" }).toUpperCase() })}>📅 Day</button>
        </div>
        <div className="eyebrow" style={{ marginBottom: 8 }}>Words</div>
        <div className="row" style={{ gap: 8, flexWrap: "wrap", marginBottom: 16 }}>{WORDS.map((w) => <button key={w} className="chip" onClick={() => add({ type: "word", text: w })}>{w}</button>)}</div>
        <div className="eyebrow" style={{ marginBottom: 8 }}>Emoji</div>
        <div className="sticker-grid">{STICKERS.map((s) => <button key={s} onClick={() => add({ type: "emoji", text: s })}>{s}</button>)}</div>
      </Sheet>
      {(selItem?.type === "poll" || selItem?.type === "ask") && (
        <div className="ed-ctx">
          <input className="field" style={{ padding: "8px 12px" }} value={selItem.q} onChange={(e) => upd(selItem.id, { q: e.target.value })} placeholder="Your question" />
          {selItem.type === "poll" && selItem.a.map((a, i) => <input key={i} className="field" style={{ padding: "8px 12px", width: 90 }} value={a} onChange={(e) => upd(selItem.id, { a: selItem.a.map((x, j) => (j === i ? e.target.value : x)) })} />)}
        </div>
      )}
    </div>
  );
}

function ItemView({ it, onText, onDone }) {
  const ref = useRef();
  useEffect(() => { if (it.editing) setTimeout(() => ref.current?.focus(), 50); }, [it.editing]);
  if (it.type === "text") {
    const f = FONTS[it.font];
    const style = { font: f.css, fontSize: 30, color: it.color, textTransform: f.upper ? "uppercase" : "none", background: it.bgOn ? (it.color === "#FFFFFF" ? "#111" : "#fff") : "transparent", padding: it.bgOn ? "4px 10px" : 0, borderRadius: 8, textShadow: it.bgOn ? "none" : "0 1px 6px rgba(0,0,0,.35)" };
    return it.editing
      ? <textarea ref={ref} className="ed-textin" style={style} value={it.text} placeholder="Type something…" rows={Math.max(1, it.text.split("\n").length)} onChange={(e) => onText(e.target.value)} onBlur={onDone} onPointerDown={(e) => e.stopPropagation()} />
      : <div className="ed-text" style={style}>{it.text || " "}</div>;
  }
  if (it.type === "emoji") return <div style={{ fontSize: 80, lineHeight: 1 }}>{it.text}</div>;
  if (it.type === "word" || it.type === "time") return <div className="ed-word">{it.text}</div>;
  if (it.type === "poll") return <div className="st-poll"><b>{it.q}</b><div><span>{it.a[0]}</span><span>{it.a[1]}</span></div></div>;
  if (it.type === "ask") return <div className="st-ask"><b>{it.q}</b><span>Type something…</span></div>;
  return null;
}

/* Flatten everything into one 1080×1920 JPEG. Poll/question stickers are left out of the image
   (they're drawn live on top in the viewer so they stay tappable). */
async function flatten({ img, bg, items, drawLayer }) {
  const c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d");
  if (img) {
    const im = await new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.src = img; });
    x.fillStyle = "#000"; x.fillRect(0, 0, W, H);
    const s = Math.max(W / im.width, H / im.height);
    x.drawImage(im, (W - im.width * s) / 2, (H - im.height * s) / 2, im.width * s, im.height * s);
  } else {
    const g = x.createLinearGradient(0, 0, W * 0.4, H); g.addColorStop(0, BG_STOPS[bg][0]); g.addColorStop(1, BG_STOPS[bg][1]); x.fillStyle = g; x.fillRect(0, 0, W, H);
  }
  x.drawImage(drawLayer, 0, 0);
  try { await document.fonts.ready; } catch {}
  const k = W / 390; // editor is ~390px wide
  for (const it of items) {
    if (it.type === "poll" || it.type === "ask") continue;
    x.save(); x.translate(it.x * W, it.y * H); x.rotate((it.r * Math.PI) / 180); x.scale(it.s * k, it.s * k);
    x.textAlign = "center"; x.textBaseline = "middle";
    if (it.type === "text" && it.text.trim()) {
      const f = FONTS[it.font];
      x.font = f.css.replace("1em", "30px");
      const lines = (f.upper ? it.text.toUpperCase() : it.text).split("\n");
      const lh = 36;
      if (it.bgOn) {
        const w = Math.max(...lines.map((l) => x.measureText(l).width)) + 20;
        x.fillStyle = it.color === "#FFFFFF" ? "#111" : "#fff"; roundRect(x, -w / 2, (-lines.length * lh) / 2 - 4, w, lines.length * lh + 8, 8); x.fill();
      } else { x.shadowColor = "rgba(0,0,0,.35)"; x.shadowBlur = 6; }
      x.fillStyle = it.color;
      lines.forEach((l, i) => x.fillText(l, 0, (i - (lines.length - 1) / 2) * lh));
    } else if (it.type === "emoji") { x.font = "80px sans-serif"; x.fillText(it.text, 0, 0); }
    else if (it.type === "word" || it.type === "time") {
      x.font = "700 24px Poppins, sans-serif"; const w = x.measureText(it.text).width + 32;
      const g = x.createLinearGradient(-w / 2, 0, w / 2, 0); g.addColorStop(0, "#FFB3C3"); g.addColorStop(1, "#FFD58A");
      x.fillStyle = g; roundRect(x, -w / 2, -24, w, 48, 14); x.fill(); x.fillStyle = "#5A1A28"; x.fillText(it.text, 0, 1);
    }
    x.restore();
  }
  return await new Promise((res) => c.toBlob(res, "image/jpeg", 0.88));
}
function roundRect(x, l, t, w, h, r) { x.beginPath(); x.moveTo(l + r, t); x.arcTo(l + w, t, l + w, t + h, r); x.arcTo(l + w, t + h, l, t + h, r); x.arcTo(l, t + h, l, t, r); x.arcTo(l, t, l + w, t, r); x.closePath(); }
