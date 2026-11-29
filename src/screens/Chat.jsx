import React, { useEffect, useMemo, useRef, useState } from "react";
import { store, useMe, useList, compressImage, uid as newId, todayKey } from "../lib/store";
import { Icon, Avatar, Sheet, toast, burst, haptic, Portal } from "../ui";
import { myNameForPartner, N, markActive, earn } from "../lib/love";
import { saveMedia } from "./Stories";
import { presence } from "./Home";

const STICKERS = {
  Love: ["🥰", "😘", "💞", "🫶", "💌", "💋", "🌹", "😍", "🥺", "🤗", "💍", "❤️‍🔥"],
  Mood: ["😂", "😭", "🙈", "😤", "😴", "🤭", "😏", "🫠", "🥹", "😌", "🤪", "💅"],
  Cute: ["🐣", "🐻", "🐱", "🐶", "🦋", "🌸", "🍓", "🧸", "🌙", "⭐", "🍰", "☕"],
};
const WORDS = ["MISS YOU", "MINE 💍", "GOOD MORNING ☀️", "GOODNIGHT 🌙", "CALL ME 📞", "ILY", "COME HERE", "PROUD OF YOU", "SORRY 🥺", "HUGS 🤗"];
const QUICK = ["❤️", "😂", "🥺", "😍", "🔥", "😮"];

export default function Chat() {
  const { me, partnerId, my, partner, seen } = useMe();
  const msgs = useList("messages");
  const [text, setText] = useState("");
  const [stick, setStick] = useState(false);
  const [rec, setRec] = useState(null);
  const [menu, setMenu] = useState(null);
  const [reply, setReply] = useState(null);
  const [viewImg, setViewImg] = useState(null);
  const body = useRef(), fileRef = useRef(), taRef = useRef();
  const pr = presence(seen?.[partnerId]);
  const online = pr.on;

  useEffect(() => { store.fast++; return () => { store.fast = Math.max(0, store.fast - 1); }; }, []);
  useEffect(() => { body.current?.scrollTo({ top: body.current.scrollHeight, behavior: msgs.length > 30 ? "auto" : "smooth" }); }, [msgs.length]);
  // read receipts
  const lastTheirs = msgs.filter((m) => m.by === partnerId).slice(-1)[0];
  useEffect(() => {
    if (lastTheirs && (my.readAt || 0) < lastTheirs.ts) store.put("profiles", me, { readAt: Date.now() }, { merge: true });
  }, [lastTheirs?.id]);

  const send = async (doc, preview) => {
    const id = newId();
    const full = { ...doc, ts: Date.now(), ...(reply ? { replyTo: { id: reply.id, text: reply.text || (reply.type === "image" ? "📷 Photo" : reply.type === "voice" ? "🎙️ Voice note" : reply.sticker), by: reply.by } } : {}) };
    setReply(null);
    await store.put("messages", id, full, { notify: { ...N(myNameForPartner(), preview, "/#chat"), feed: false } });
    markActive();
    const n = Object.keys(store.docs.coins || {}).filter((k) => k.startsWith(`chat_${todayKey()}_${me}`)).length;
    if (n < 5) earn(`chat_${todayKey()}_${me}_${n}`, 1, "Chatting", true);
  };
  const sendText = () => {
    const t = text.trim();
    if (!t) return;
    setText("");
    taRef.current?.focus();
    const emojiOnly = /^(\p{Extended_Pictographic}|️|‍|\s){1,6}$/u.test(t);
    send(emojiOnly && t.length <= 8 ? { type: "sticker", sticker: t } : { type: "text", text: t }, t);
  };
  const sendImage = async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    e.target.value = "";
    toast("Sending photo…", "📷");
    const url = await store.upload(await compressImage(f, 1600));
    send({ type: "image", media: url }, "📷 Sent you a photo");
  };

  // voice notes
  const startRec = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"].find((t) => window.MediaRecorder?.isTypeSupported?.(t)) || "";
      const mr = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
      const chunks = [];
      mr.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      mr.start();
      haptic(20);
      const r = { mr, stream, chunks, t0: Date.now(), type: mr.mimeType || type || "audio/webm" };
      setRec(r);
    } catch { toast("Microphone access is needed for voice notes", "🎙️"); }
  };
  const stopRec = async (sendIt) => {
    const r = rec; if (!r) return;
    setRec(null);
    await new Promise((res) => { r.mr.onstop = res; r.mr.stop(); });
    r.stream.getTracks().forEach((t) => t.stop());
    if (!sendIt) return;
    const dur = Math.round((Date.now() - r.t0) / 1000);
    if (dur < 1) return;
    const blob = new Blob(r.chunks, { type: r.type.split(";")[0] });
    const url = await store.upload(blob);
    send({ type: "voice", media: url, dur }, `🎙️ Voice note (${dur}s)`);
  };

  const react = async (m, e) => {
    setMenu(null);
    const cur = m.reactions?.[me];
    await store.put("messages", m.id, { reactions: { [me]: cur === e ? null : e } }, { merge: true, notify: m.by !== me && cur !== e ? { ...N(myNameForPartner(), `Reacted ${e} to "${(m.text || "your message").slice(0, 40)}"`, "/#chat"), feed: false } : undefined });
    if (e === "❤️" && cur !== e) burst("hearts");
  };

  const items = useMemo(() => {
    const out = [];
    let lastDay = null;
    msgs.forEach((m, i) => {
      const d = todayKey(new Date(m.ts));
      if (d !== lastDay) { out.push({ sep: d }); lastDay = d; }
      const prev = msgs[i - 1];
      out.push({ m, cont: prev && prev.by === m.by && m.ts - prev.ts < 120e3 && todayKey(new Date(prev.ts)) === d });
    });
    return out;
  }, [msgs]);
  const lastMine = [...msgs].reverse().find((m) => m.by === me);
  const seenIt = lastMine && (partner?.readAt || 0) >= lastMine.ts;

  return (
    <div className={"chat chat-wall-" + (my.wall ?? 1)}>
      <div className="chat-head">
        <Avatar p={partner} size={42} online={!!online} />
        <div className="grow">
          <h3>{partner?.name}</h3>
          <p className={online ? "pr-on" : ""}>{pr.text}{partner?.status ? ` · ${partner.status}` : ""}</p>
        </div>
        <button className="icon-btn soft" onClick={() => { store.notify(N(`📞 ${myNameForPartner()} wants to call`, "Pick up your phone, they miss your voice 🥺", "/#chat")); toast("Call request sent", "📞"); }} aria-label="Ask for a call" style={{ width: 40, height: 40 }}>📞</button>
      </div>

      <div className="chat-body" ref={body}>
        {msgs.length === 0 && <div className="empty" style={{ marginTop: 60 }}><div className="empty-e">💬</div><h4>Your private little corner</h4><p>Just you two. Say something sweet.</p></div>}
        {items.map((it, i) => it.sep ? (
          <div key={"s" + it.sep} className="day-sep">{it.sep === todayKey() ? "Today" : new Date(it.sep + "T12:00").toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" })}</div>
        ) : (
          <Msg key={it.m.id} m={it.m} me={me} cont={it.cont} onMenu={() => setMenu(it.m)} onDouble={() => react(it.m, "❤️")} onImg={setViewImg} names={{ [me]: "You", [partnerId]: partner?.name }} />
        ))}
        {lastMine && <div className="msg-meta" style={{ alignSelf: "flex-end" }}>{seenIt ? "Seen 💗" : "Delivered"}</div>}
      </div>

      {reply && <div className="replying"><Icon name="reply" size={16} /> <span className="grow" style={{ overflow: "hidden", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>Replying to {reply.by === me ? "yourself" : partner?.name}: {reply.text || "media"}</span><button onClick={() => setReply(null)}><Icon name="close" size={16} /></button></div>}
      <div className="chat-input">
        {rec ? (<>
          <button className="icon-btn" onClick={() => stopRec(false)} aria-label="Cancel"><Icon name="trash" /></button>
          <RecTimer t0={rec.t0} />
          <button className="icon-btn send" onClick={() => stopRec(true)} aria-label="Send voice"><Icon name="send" /></button>
        </>) : (<>
          <button className="icon-btn" onClick={() => fileRef.current.click()} aria-label="Photo"><Icon name="image" /></button>
          <textarea ref={taRef} rows={1} value={text} placeholder="Message…" onChange={(e) => { setText(e.target.value); e.target.style.height = "auto"; e.target.style.height = Math.min(120, e.target.scrollHeight) + "px"; }} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !/Mobi/.test(navigator.userAgent)) { e.preventDefault(); sendText(); } }} />
          <button className="icon-btn" onClick={() => setStick(true)} aria-label="Stickers"><Icon name="smile" /></button>
          {text.trim() ? <button className="icon-btn send" onClick={sendText} aria-label="Send"><Icon name="send" /></button> : <button className="icon-btn" onClick={startRec} aria-label="Voice note"><Icon name="mic" /></button>}
        </>)}
      </div>
      <input ref={fileRef} type="file" accept="image/*" hidden onChange={sendImage} />

      <Sheet open={stick} onClose={() => setStick(false)} title="Stickers">
        <div className="row" style={{ flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
          {WORDS.map((w) => <button key={w} className="chip" style={{ fontFamily: "var(--display)", fontWeight: 600 }} onClick={() => { send({ type: "word", text: w }, w); setStick(false); }}>{w}</button>)}
        </div>
        {Object.entries(STICKERS).map(([k, list]) => (
          <div key={k} style={{ marginBottom: 16 }}>
            <div className="eyebrow" style={{ marginBottom: 8 }}>{k}</div>
            <div className="sticker-grid">{list.map((s) => <button key={s} onClick={() => { send({ type: "sticker", sticker: s }, s); setStick(false); }}>{s}</button>)}</div>
          </div>
        ))}
      </Sheet>

      <Sheet open={!!menu} onClose={() => setMenu(null)}>
        {menu && (<div className="col" style={{ alignItems: "center", gap: 16 }}>
          <div className="react-bar">{QUICK.map((e) => <button key={e} onClick={() => react(menu, e)}>{e}</button>)}</div>
          <div className="list" style={{ width: "100%" }}>
            <button className="li" onClick={() => { setReply(menu); setMenu(null); taRef.current?.focus(); }}><Icon name="reply" /> Reply</button>
            {menu.text && <button className="li" onClick={() => { navigator.clipboard?.writeText(menu.text); toast("Copied", "📋"); setMenu(null); }}><Icon name="share" /> Copy</button>}
            {menu.media && <button className="li" onClick={() => { saveMedia(menu.media, menu.type === "voice" ? "voice-note.m4a" : "lovebirds.jpg"); setMenu(null); }}><Icon name="download" /> Save to phone</button>}
            {menu.by === me && <button className="li" style={{ color: "#E5484D" }} onClick={() => { store.put("messages", menu.id, { deleted: true }, { merge: true }); setMenu(null); }}><Icon name="trash" /> Unsend</button>}
          </div>
        </div>)}
      </Sheet>
      {viewImg && <Portal><div className="viewer" onClick={() => setViewImg(null)}><div className="viewer-media"><img src={viewImg} alt="" style={{ objectFit: "contain" }} /></div><div className="viewer-top" style={{ display: "flex", justifyContent: "flex-end", gap: 6 }}><button className="vb" onClick={(e) => { e.stopPropagation(); saveMedia(viewImg); }}><Icon name="download" /></button><button className="vb"><Icon name="close" /></button></div></div></Portal>}
    </div>
  );
}

function RecTimer({ t0 }) {
  const [, f] = useState(0);
  useEffect(() => { const i = setInterval(() => f((x) => x + 1), 250); return () => clearInterval(i); }, []);
  const s = Math.floor((Date.now() - t0) / 1000);
  return <div className="rec"><i /> {Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")} <span className="muted" style={{ fontWeight: 600, marginLeft: "auto", fontSize: 13 }}>Recording…</span></div>;
}

function Msg({ m, me, cont, onMenu, onDouble, onImg, names }) {
  const mine = m.by === me;
  const t = useRef(0), lp = useRef();
  const reacts = Object.values(m.reactions || {}).filter(Boolean);
  const handlers = {
    onClick: () => { const n = Date.now(); if (n - t.current < 300) onDouble(); t.current = n; },
    onPointerDown: () => { lp.current = setTimeout(() => { haptic(15); onMenu(); }, 420); },
    onPointerUp: () => clearTimeout(lp.current), onPointerLeave: () => clearTimeout(lp.current),
    onContextMenu: (e) => { e.preventDefault(); onMenu(); },
  };
  let inner;
  if (m.type === "sticker") inner = <div className="bubble sticker">{m.sticker}</div>;
  else if (m.type === "word") inner = <div className="bubble" style={{ fontFamily: "var(--display)", fontWeight: 700, fontSize: 20, letterSpacing: "-.01em", padding: "14px 20px", background: "linear-gradient(135deg, #FFB3C3, #FFD58A)", color: "#5A1A28", transform: `rotate(${mine ? 2 : -2}deg)` }}>{m.text}</div>;
  else if (m.type === "image") inner = <div className="bubble img"><img src={m.media} alt="" onClick={(e) => { e.stopPropagation(); onImg(m.media); }} /></div>;
  else if (m.type === "voice") inner = <div className="bubble"><Voice m={m} /></div>;
  else inner = (
    <div className="bubble">
      {m.ref && <div className="ref"><img src={m.ref.media} alt="" /> Replied to a story</div>}
      {m.replyTo && <div className="ref">{names[m.replyTo.by] || ""}: {String(m.replyTo.text || "").slice(0, 60)}</div>}
      {m.text}
    </div>
  );
  return (
    <div className={`msg ${mine ? "me" : "them"} ${cont ? "cont" : "gap"} ${reacts.length ? "has-react" : ""}`} {...handlers}>
      {inner}
      {reacts.length > 0 && <span className="msg-react">{reacts.join("")}</span>}
      {!cont && <span className="msg-meta" style={{ order: -1, margin: "0 6px 3px" }}>{new Date(m.ts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span>}
    </div>
  );
}

function Voice({ m }) {
  const [playing, setPlaying] = useState(false);
  const [prog, setProg] = useState(0);
  const a = useRef();
  const bars = useMemo(() => { let h = 0; for (const c of m.id) h = (h * 31 + c.charCodeAt(0)) >>> 0; return Array.from({ length: 28 }, (_, i) => 25 + ((h >> (i % 24)) & 7) * 10 + Math.sin(i) * 8); }, [m.id]);
  const toggle = (e) => {
    e.stopPropagation();
    if (!a.current) {
      a.current = new Audio(m.media);
      a.current.ontimeupdate = () => setProg(a.current.currentTime / (a.current.duration || m.dur || 1));
      a.current.onended = () => { setPlaying(false); setProg(0); };
    }
    if (playing) { a.current.pause(); setPlaying(false); } else { a.current.play(); setPlaying(true); }
  };
  return (
    <div className="voice">
      <button onClick={toggle} aria-label="Play">{playing ? <Icon name="pause" size={16} fill="currentColor" stroke={0} /> : <Icon name="playtri" size={16} fill="currentColor" stroke={0} />}</button>
      <div className="wave">{bars.map((h, i) => <i key={i} className={i / bars.length < prog ? "on" : ""} style={{ height: Math.min(100, h) + "%" }} />)}</div>
      <span style={{ fontSize: 12, fontWeight: 700, opacity: .8 }}>0:{String(m.dur || 0).padStart(2, "0")}</span>
    </div>
  );
}
