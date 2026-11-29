import React, { useEffect, useRef, useState } from "react";
import { store, useMe, useList, compressImage, timeAgo, uid as newId } from "../lib/store";
import { Icon, Avatar, Sheet, toast, burst, Portal, haptic } from "../ui";
import { earn, countToday, myNameForPartner, N, markActive } from "../lib/love";
import StoryCreator from "./StoryCreator";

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

/* ---------------- Composer: the Instagram-style creator ---------------- */
export function Composer({ onClose, prompt }) {
  return <StoryCreator onClose={onClose} prompt={prompt} />;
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
  const y0 = useRef(null);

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
      <div className="tapzones" onPointerDown={(e) => { setPaused(true); y0.current = e.clientY; }} onPointerUp={(e) => { setPaused(false); if (e.clientY - (y0.current || e.clientY) > 90) onClose(); }}>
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
          {p.by === me && <button className="vb" onClick={() => { setPaused(true); if (window.confirm?.("Delete this story?") !== false) { store.put("posts", p.id, { deleted: true }, { merge: true }); toast("Story deleted"); next(); } else setPaused(false); }} aria-label="Delete"><Icon name="trash" /></button>}
          <button className="vb" onClick={onClose} aria-label="Close"><Icon name="close" /></button>
        </div>
      </div>
      {p.caption && <div className="viewer-cap"><span>{p.caption}</span></div>}
      {p.poll && <StoryPoll p={p} me={me} onPause={setPaused} />}
      {p.ask && <StoryAsk p={p} me={me} author={author} onPause={setPaused} />}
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

function StoryPoll({ p, me, onPause }) {
  const votes = p.votes || {};
  const mine = votes[me];
  const counts = [0, 1].map((i) => Object.values(votes).filter((v) => v === i).length);
  const total = counts[0] + counts[1];
  const vote = (i) => {
    if (mine !== undefined || p.by === me) return;
    haptic(20);
    store.put("posts", p.id, { votes: { [me]: i } }, { merge: true, notify: N(`📊 ${myNameForPartner()} voted on your poll`, `"${p.poll.q}" → ${p.poll.a[i]}`, "/#home") });
  };
  const show = mine !== undefined || p.by === me;
  return (
    <div className="ed-item" style={{ left: p.poll.x * 100 + "%", top: p.poll.y * 100 + "%", transform: `translate(-50%,-50%) rotate(${p.poll.r}deg) scale(${p.poll.s})`, zIndex: 4 }} onPointerDown={(e) => { e.stopPropagation(); onPause(true); }} onPointerUp={(e) => { e.stopPropagation(); onPause(false); }}>
      <div className="st-poll live"><b>{p.poll.q}</b><div>{p.poll.a.map((a, i) => (
        <button key={i} onClick={() => vote(i)} className={mine === i ? "mine" : ""}>
          {show && <i style={{ width: (total ? (counts[i] / total) * 100 : 0) + "%" }} />}<span>{a}</span>{show && <em>{total ? Math.round((counts[i] / total) * 100) : 0}%</em>}
        </button>))}</div></div>
    </div>
  );
}
function StoryAsk({ p, me, author, onPause }) {
  const [t, setT] = useState("");
  const send = async () => {
    if (!t.trim()) return;
    await store.put("messages", newId(), { type: "text", text: `💬 "${p.ask.q}"\n${t.trim()}`, ts: Date.now(), ref: { post: p.id, media: p.media } }, { notify: { ...N(myNameForPartner(), `Answered your question: ${t.trim()}`, "/#chat"), feed: true } });
    setT(""); toast("Sent to the chat 💬"); onPause(false);
  };
  return (
    <div className="ed-item" style={{ left: p.ask.x * 100 + "%", top: p.ask.y * 100 + "%", transform: `translate(-50%,-50%) rotate(${p.ask.r}deg) scale(${p.ask.s})`, zIndex: 4 }} onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}>
      <div className="st-ask"><b>{p.ask.q}</b>{p.by === me ? <span>Answers arrive in your chat</span> : <input value={t} onFocus={() => onPause(true)} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => e.key === "Enter" && send()} placeholder="Type your answer…" />}</div>
    </div>
  );
}
