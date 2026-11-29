import React, { useRef, useState } from "react";
import { store, useMe, compressImage, DEMO } from "../lib/store";
import { Icon, Avatar, Sheet, toast, Segmented } from "../ui";
import { enablePush, pushState, isIOS, isStandalone } from "../lib/love";
import { PushCard } from "./Onboarding";

const COLORS = ["#F0506E", "#FF7A59", "#E8A33D", "#3FA37C", "#3E86D6", "#8B6CF0", "#D14FA0", "#2B1E1A"];
const EMOJIS = ["🐦", "🦋", "🌸", "🌻", "🍓", "🐻", "🐱", "🦊", "🌙", "⭐", "🍒", "🫶"];
const WALLS = [["Plain", 0], ["Dots", 1], ["Glow", 2], ["Hearts", 3]];

export default function Settings({ open, onClose }) {
  const { me, my, partner, session } = useMe();
  const [edit, setEdit] = useState(null);
  const [val, setVal] = useState("");
  const [ps, setPs] = useState(pushState());
  const photo = useRef();
  const set = (patch) => store.put("profiles", me, patch, { merge: true });
  const startEdit = (k) => { setEdit(k); setVal(my[k] || ""); };
  const upPhoto = async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    const url = await store.upload(await compressImage(f, 400, 0.85));
    set({ photo: url }); toast("Looking good 😍");
  };
  const testPush = async () => {
    if (DEMO) return toast("Notifications work in the real app", "🔔");
    await store.notify({ title: "🐦 Lovebirds", body: "Notifications are working! 💞", url: "/", self: true });
    toast("Test sent, check your lock screen", "🔔");
  };
  return (
    <Sheet open={open} onClose={onClose} full title="Your settings">
      <div className="center" style={{ marginBottom: 18 }}>
        <button onClick={() => photo.current.click()} style={{ position: "relative", display: "inline-block" }}>
          <Avatar p={my} size={92} />
          <span className="icon-btn acc" style={{ position: "absolute", right: -4, bottom: -4, width: 32, height: 32 }}><Icon name="camera" size={16} /></span>
        </button>
        <input ref={photo} type="file" accept="image/*" hidden onChange={upPhoto} />
        <h3 style={{ marginTop: 10, fontWeight: 700, fontSize: 20 }}>{my.name}</h3>
        <p className="tiny muted" style={{ fontWeight: 700 }}>{my.crown} when winning · paired with {partner?.name}</p>
      </div>

      <div className="eyebrow" style={{ margin: "0 4px 8px" }}>Profile</div>
      <div className="list">
        <button className="li" onClick={() => startEdit("name")}><span className="ic" style={{ background: "#F0506E" }}>🙂</span>Your name<span className="val">{my.name} <Icon name="right" size={16} /></span></button>
        <button className="li" onClick={() => startEdit("calls")}><span className="ic" style={{ background: "#FF7A59" }}>💞</span>You call them<span className="val">{my.calls} <Icon name="right" size={16} /></span></button>
        <button className="li" onClick={() => setEdit("parent")}><span className="ic" style={{ background: "#7FC8A9" }}>👶</span>The baby calls me<span className="val">{my.parentName || (my.crown === "King" ? "Dada" : "Mama")} <Icon name="right" size={16} /></span></button>
        <button className="li" onClick={() => setEdit("crown")}><span className="ic" style={{ background: "#E8A33D" }}>👑</span>Winner title<span className="val">{my.crown} <Icon name="right" size={16} /></span></button>
        {my.photo && <button className="li" onClick={() => set({ photo: null })}><span className="ic" style={{ background: "#B3A49C" }}>🗑️</span>Remove photo</button>}
      </div>

      <div className="eyebrow" style={{ margin: "20px 4px 8px" }}>Your look (only on your phone)</div>
      <div className="card">
        <span className="label" style={{ marginTop: 0 }}>Accent colour</span>
        <div className="swatches">{COLORS.map((c) => <button key={c} className={"swatch" + (my.color === c ? " on" : "")} style={{ background: c }} onClick={() => set({ color: c })} />)}</div>
        <span className="label">Icon</span>
        <div className="row" style={{ flexWrap: "wrap", gap: 6 }}>{EMOJIS.map((e) => <button key={e} className={"chip" + (my.emoji === e ? " acc" : "")} style={{ width: 44, justifyContent: "center", padding: 0, fontSize: 18 }} onClick={() => set({ emoji: e })}>{e}</button>)}</div>
        <span className="label">Appearance</span>
        <Segmented value={!my.theme ? "dark" : my.theme === "auto" ? "system" : my.theme} onChange={(v) => set({ theme: v })} options={[{ v: "dark", l: "Dark" }, { v: "light", l: "Light" }, { v: "system", l: "Phone" }]} />
        <span className="label">Chat wallpaper</span>
        <div className="grid2" style={{ gridTemplateColumns: "repeat(4,1fr)" }}>
          {WALLS.map(([l, i]) => <button key={i} className={"chat-wall-" + i} onClick={() => set({ wall: i })} style={{ height: 70, borderRadius: 16, boxShadow: (my.wall ?? 1) === i ? "0 0 0 2.5px var(--accent)" : "0 0 0 1px var(--line)", fontSize: 12, fontWeight: 700, display: "grid", placeItems: "end center", paddingBottom: 6 }}>{l}</button>)}
        </div>
      </div>

      <div className="eyebrow" style={{ margin: "20px 4px 8px" }}>Notifications</div>
      <div className="list">
        <button className="li" onClick={async () => { await enablePush(); setPs(pushState()); }}><span className="ic" style={{ background: "#34C759" }}><Icon name="bell" size={16} /></span>Push notifications<span className="val">{ps === "granted" ? "On ✓" : ps === "denied" ? "Blocked" : ps === "needs-install" ? "Install first" : "Turn on"}</span></button>
        <button className="li" onClick={testPush}><span className="ic" style={{ background: "#3E86D6" }}>🧪</span>Send me a test notification</button>
      </div>
      <PushCard ps={ps} onDone={() => setPs(pushState())} />
      {isIOS() && isStandalone() && <p className="tiny muted" style={{ margin: "8px 4px", fontWeight: 700 }}>✅ Installed on your home screen. iPhone notifications are supported.</p>}

      <div className="eyebrow" style={{ margin: "20px 4px 8px" }}>Your nest</div>
      <div className="list">
        <div className="li"><span className="ic" style={{ background: "#8B6CF0" }}>🔑</span>Invite code<span className="val" style={{ fontWeight: 700, letterSpacing: ".1em" }}>{session?.code}</span></div>
        <div className="li"><span className="ic" style={{ background: "#2B1E1A" }}>🌍</span>Time zone<span className="val">{my.tz}</span></div>
        <button className="li" onClick={() => set({ tz: Intl.DateTimeFormat().resolvedOptions().timeZone })}><span className="ic" style={{ background: "#7FC8A9" }}>📍</span>Update time zone to here</button>
        <button className="li" style={{ color: "#E5484D" }} onClick={() => { if (confirm("Sign out on this phone? You'll need the invite code to get back in. Your data stays safe.")) store.logout(); }}><span className="ic" style={{ background: "#E5484D" }}>↩︎</span>Sign out</button>
      </div>
      <p className="center tiny muted" style={{ margin: "24px 0 8px", fontWeight: 700 }}>Lovebirds · made for {my.name} & {partner?.name} 💞</p>

      <Sheet open={edit === "name" || edit === "calls"} onClose={() => setEdit(null)} title={edit === "name" ? "Your name" : "What do you call them?"}>
        <input className="field" autoFocus value={val} onChange={(e) => setVal(e.target.value)} maxLength={24} />
        <button className="btn" style={{ marginTop: 14 }} disabled={!val.trim()} onClick={() => { set({ [edit]: val.trim() }); setEdit(null); }}>Save</button>
      </Sheet>
      <Sheet open={edit === "parent"} onClose={() => setEdit(null)} title="What does the baby call you?">
        <div className="choice-grid">{[["Mama", "👩"], ["Dada", "👨"], ["Mommy", "🤱"], ["Daddy", "🧔"], ["Mumu", "💗"], ["Papa", "💙"]].map(([k, e]) => <button key={k} className={"choice" + (my.parentName === k ? " on" : "")} onClick={() => { set({ parentName: k }); setEdit(null); }}><span>{e}</span>{k}</button>)}</div>
      </Sheet>
      <Sheet open={edit === "crown"} onClose={() => setEdit(null)} title="When you win, call me…">
        <div className="choice-grid">{[["Queen", "👑"], ["King", "🤴"], ["Champ", "🏆"], ["Legend", "🌟"]].map(([k, e]) => <button key={k} className={"choice" + (my.crown === k ? " on" : "")} onClick={() => { set({ crown: k }); setEdit(null); }}><span>{e}</span>{k}</button>)}</div>
      </Sheet>
    </Sheet>
  );
}
