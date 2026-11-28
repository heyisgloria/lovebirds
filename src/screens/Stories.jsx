import React, { useEffect, useRef, useState } from "react";
import { store, useMe, useList, compressImage, timeAgo, uid as newId } from "../lib/store";
import { Icon, Avatar, Sheet, toast, burst, Portal } from "../ui";
import { earn, countToday, myNameForPartner, N, markActive } from "../lib/love";

const DAY = 86400e3;
export function useStories() {
  const posts = useList("posts");
  const now = Date.now();
  return posts.filter((p) => now - p.ts < DAY);
}

export async function saveMedia(url, name = "lovebirds.jpg") {
  try {
    const blob = await (await fetch(url)).blob();
    const file = new File([blob], name, { type: blob.type || "image/jpeg" });
    if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name; a.click();
    toast("Saved to your phone", "💾");
  } catch { toast("Couldn't save, try long-pressing the photo", "🙈"); }
}

/* ---------------- Composer ---------------- */
export function Composer({ onClose, prompt }) {
  const [file, setFile] = useState(null);
  const [prev, setPrev] = useState(null);
  const [cap, setCap] = useState(prompt ? "" : "");
  const [busy, setBusy] = useState(false);
  const cam = useRef(), lib = useRef();
  useEffect(() => { setTimeout(() => cam.current?.click(), 250); }, []);
  const pick = (e) => { const f = e.target.files?.[0]; if (!f) return; setFile(f); setPrev(URL.createObjectURL(f)); };
  const post = async () => {
    setBusy(true);
    try {
      const blob = await compressImage(file);
      const url = await store.upload(blob);
      const id = newId();
      await store.put("posts", id, { media: url, caption: cap.trim(), ts: Date.now(), prompt: prompt || null }, { notify: N(`📸 ${myNameForPartner()} just posted`, cap.trim() || "Tap to see what they're up to 👀", "/#home") });
      if (countToday("story_") < 3) earn(`story_${Date.now()}_${new Date().toISOString().slice(0, 10)}`, 5, "Shared your day");
      markActive();
      burst("hearts");
      onClose(true);
    } catch (e) { toast(e.message || "Upload failed", "😕"); }
    setBusy(false);
  };
  return (
    <Portal><div className="composer">
      <div className="composer-prev">
        {prev ? <img src={prev} alt="" /> : (
          <div className="center" style={{ padding: 30 }}>
            <div style={{ fontSize: 56 }}>📸</div>
            <h3 className="display" style={{ fontSize: 22, marginTop: 10 }}>Show them your world</h3>
            <p style={{ opacity: .7, marginTop: 6, fontWeight: 600 }}>{prompt || "Your POV. No filters needed."}</p>
          </div>
        )}
        {prev && <input className="composer-cap" placeholder="Add a caption…" value={cap} onChange={(e) => setCap(e.target.value)} maxLength={120} />}
        <button className="vb" style={{ position: "absolute", top: 12, left: 12, background: "rgba(0,0,0,.35)" }} onClick={() => onClose(false)} aria-label="Close"><Icon name="close" /></button>
      </div>
      <div className="composer-bar">
        <button className="vb" onClick={() => lib.current.click()} aria-label="Library"><Icon name="image" size={26} /></button>
        {prev ? (
          <button className="btn" style={{ flex: 1, maxWidth: 220 }} disabled={busy} onClick={post}>{busy ? "Sending…" : <>Share with them <Icon name="send" size={18} /></>}</button>
        ) : (
          <button className="shutter" onClick={() => cam.current.click()} aria-label="Camera"><i /></button>
        )}
        <button className="vb" onClick={() => { setFile(null); setPrev(null); cam.current.click(); }} aria-label="Retake"><Icon name="camera" size={26} /></button>
      </div>
      <input ref={cam} type="file" accept="image/*" capture="environment" hidden onChange={pick} />
      <input ref={lib} type="file" accept="image/*" hidden onChange={pick} />
    </div></Portal>
  );
}

/* ---------------- Viewer ---------------- */
const REACTS = ["😍", "😂", "🥺", "🔥", "💗"];
export function StoryViewer({ posts, start = 0, onClose }) {
  const { me, partner, my } = useMe();
  const [i, setI] = useState(start);
  const [paused, setPaused] = useState(false);
  const [pop, setPop] = useState(null);
  const [text, setText] = useState("");
  const [folderOpen, setFolderOpen] = useState(false);
  const p = posts[i];
  const author = p?.by === me ? my : partner;
  const timer = useRef();

  useEffect(() => {
    if (!p) return onClose();
    if (p.by !== me && !p.seenBy?.[me]) store.put("posts", p.id, { seenBy: { [me]: Date.now() } }, { merge: true });
    clearTimeout(timer.current);
    if (!paused) timer.current = setTimeout(() => next(), 5500);
    return () => clearTimeout(timer.current);
  }, [i, paused, p?.id]);
  const next = () => (i < posts.length - 1 ? setI(i + 1) : onClose());
  const prev = () => (i > 0 ? setI(i - 1) : setI(0));

  const react = async (e) => {
    setPop({ e, k: Date.now() });
    await store.put("posts", p.id, { reactions: { [me]: e } }, { merge: true, notify: p.by !== me ? N(`${myNameForPartner()} reacted ${e}`, p.caption ? `to "${p.caption}"` : "to your story", "/#home") : undefined });
    if (p.by !== me) earn(`react_${p.id}`, 2, "Reacted", true);
  };
  const reply = async () => {
    if (!text.trim()) return;
    const id = newId();
    await store.put("messages", id, { type: "text", text: text.trim(), ts: Date.now(), ref: { post: p.id, media: p.media } }, { notify: N(myNameForPartner(), `Replied to your story: ${text.trim()}`, "/#chat") });
    setText(""); setPaused(false); toast("Reply sent", "💬");
  };
  if (!p) return null;
  return (
    <Portal><div className="viewer">
      <div className="viewer-media"><img src={p.media} alt="" /></div>
      <div className="tapzones" onPointerDown={() => setPaused(true)} onPointerUp={() => setPaused(false)}>
        <div onClick={prev} /><div onClick={next} />
      </div>
      <div className="viewer-top">
        <div className={"bars" + (paused ? " paused" : "")}>{posts.map((x, j) => <div key={x.id}><i key={j === i ? "run" + i : j} className={j < i ? "done" : j === i ? "run" : ""} style={{ "--dur": "5.5s" }} /></div>)}</div>
        <div className="viewer-meta">
          <Avatar p={author} size={34} />
          <div className="grow">{p.by === me ? "You" : author?.name} <span className="muted">· {timeAgo(p.ts)}</span>
            {p.prompt && <div className="muted tiny">🎯 {p.prompt}</div>}
          </div>
          <button className="vb" onClick={() => { setPaused(true); saveMedia(p.media); }} aria-label="Save"><Icon name="download" /></button>
          <button className="vb" onClick={() => { setPaused(true); setFolderOpen(true); }} aria-label="Add to folder"><Icon name="folder" /></button>
          <button className="vb" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
      </div>
      {p.caption && <div className="viewer-cap"><span>{p.caption}</span></div>}
      {pop && <div key={pop.k} className="react-pop">{pop.e}</div>}
      <div className="viewer-bottom">
        {p.by !== me ? (<>
          <input placeholder={`Reply to ${author?.name || "them"}…`} value={text} onFocus={() => setPaused(true)} onBlur={() => !text && setPaused(false)} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === "Enter" && reply()} />
          {text ? <button className="vb" onClick={reply} style={{ background: "var(--accent)" }}><Icon name="send" /></button> :
            <div className="reacts">{REACTS.slice(0, 3).map((e) => <button key={e} className="vb" onClick={() => react(e)}>{e}</button>)}</div>}
        </>) : (
          <div className="row grow" style={{ justifyContent: "space-between", padding: "0 6px" }}>
            <span style={{ fontWeight: 700, fontSize: 14 }}>{p.seenBy && Object.keys(p.seenBy).length ? `👀 Seen by ${partner?.name}` : "Not seen yet"}</span>
            <span style={{ fontSize: 22 }}>{Object.values(p.reactions || {}).join(" ")}</span>
          </div>
        )}
      </div>
      <FolderSheet open={folderOpen} post={p} onClose={() => { setFolderOpen(false); setPaused(false); }} />
    </div></Portal>
  );
}

export function FolderSheet({ open, post, onClose }) {
  const folders = useList("folders");
  const [name, setName] = useState("");
  const add = async (f) => {
    const on = !post.folders?.[f.id];
    await store.put("posts", post.id, { folders: { [f.id]: on } }, { merge: true });
    toast(on ? `Added to ${f.name}` : `Removed from ${f.name}`, f.emoji);
  };
  const create = async () => {
    if (!name.trim()) return;
    const id = newId();
    const emo = ["📁", "💞", "🌸", "✈️", "🍝", "📸", "🌙"][Math.floor(Math.random() * 7)];
    await store.put("folders", id, { name: name.trim(), emoji: emo, ts: Date.now() });
    setName("");
    add({ id, name: name.trim(), emoji: emo });
  };
  return (
    <Sheet open={open} onClose={onClose} title="Save to a folder">
      <div className="col">
        {folders.map((f) => (
          <button key={f.id} className="env-card" onClick={() => add(f)}>
            <div className="env-ic">{f.emoji}</div>
            <div className="grow"><b>{f.name}</b></div>
            {post?.folders?.[f.id] && <Icon name="check" style={{ color: "var(--accent)" }} />}
          </button>
        ))}
        <div className="row" style={{ marginTop: 8 }}>
          <input className="field" placeholder="New folder, e.g. 'Date nights'" value={name} onChange={(e) => setName(e.target.value)} />
          <button className="btn sm" onClick={create}>Add</button>
        </div>
      </div>
    </Sheet>
  );
}
