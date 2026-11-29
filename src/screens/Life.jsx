// "Our Life" — a shared, live life simulation: avatars, a home you buy and decorate together,
// a mall with a shared cart, everyday actions, outings with a ride, and talking via bubbles & voice notes.
import React, { useEffect, useMemo, useRef, useState } from "react";
import { store, useMe, useCol, useList, todayKey, uid as newId } from "../lib/store";
import { Icon, Avatar as PAvatar, Header, Sheet, Coin, toast, burst, haptic, Segmented, Empty, Portal } from "../ui";
import { useCoins, spend, earn, myNameForPartner, N, markActive } from "../lib/love";
import { Avatar, DEFAULT_LOOK } from "../sim/Avatar";
import { RoomBG, MallBG, AgentBG, RoadBG, Car, VenueBG, isNight } from "../sim/Scenes";
import { HOUSES, ROOMS, FURNITURE, GROCERIES, RECIPES, CLOTHES, RIDES, OUTINGS, MOVIES, MENU, SKINS, HAIR_COLORS, HAIR_STYLES } from "../sim/catalog";
import { BabySVG, moodOf } from "../Baby";
import { nav } from "../App";

const FMAP = Object.fromEntries(FURNITURE.map((f) => [f.k, f]));
const put = (id, doc, notify) => store.put("sim", id, doc, { merge: true, ...(notify ? { notify } : {}) });
const live = (p) => p && Date.now() - (p.t || 0) < 150e3;
const DRIVE_MS = 12000;

/* ================= Ask first: shared decisions need the other person's yes ================= */
export function ask(type, payload, text, emoji = "💞") {
  const me = store.session.uid;
  const id = "r" + newId();
  return put("world", { requests: { [id]: { type, payload, text, emoji, by: me, ts: Date.now(), status: "pending" } } },
    { ...N(`${emoji} ${myNameForPartner()} is asking…`, `${text}. Open Life to say yes or no 💞`, "/#life"), sticky: true });
}
const coinTotal = () => Object.values(store.docs.coins || {}).reduce((a, c) => a + (c.amt || 0), 0);
/** Runs on the phone of the person who says yes. Returns an error message if it can't happen. */
export async function runRequest(r) {
  const w = store.docs.sim?.world || {};
  const p = r.payload || {};
  switch (r.type) {
    case "house": {
      const h = HOUSES.find((x) => x.k === p.house);
      if (coinTotal() < h.price) return `You need ${h.price - coinTotal()} more coins. Play games together to earn them!`;
      await spend(h.price, `Bought the ${h.n} 🔑`);
      await put("world", { house: h.k, movedIn: Date.now() });
      burst("confetti"); return null;
    }
    case "checkout": {
      const cart = Object.entries(w.cart || {}).filter(([id, v]) => v && p.ids.includes(id));
      const lookup = (c) => (c.kind === "grocery" ? GROCERIES : c.kind === "clothes" ? CLOTHES : FURNITURE).find((x) => x.k === c.key);
      const sum = cart.reduce((a, [, c]) => a + (lookup(c)?.price || 0), 0);
      if (coinTotal() < sum) return `We need ${sum - coinTotal()} more coins 🪙`;
      const storage = {}, pantry = { ...(w.pantry || {}) }, closet = {};
      cart.forEach(([id, c]) => { if (c.kind === "furniture") storage[id] = c.key; else if (c.kind === "grocery") pantry[c.key] = (pantry[c.key] || 0) + 1; else closet[c.key] = true; });
      await spend(sum, `Shopping at the mall 🛍️ (${cart.length} items)`);
      await put("world", { storage, pantry, closet, cart: Object.fromEntries(cart.map(([id]) => [id, null])) });
      burst("confetti"); return null;
    }
    case "setup": {
      const storage = Object.entries(w.storage || {}).filter(([, v]) => v);
      const rooms = {}, counts = {};
      storage.forEach(([id, key]) => {
        const f = FMAP[key]; if (!f) return;
        const rm = f.room; counts[rm] = (counts[rm] || 0) + 1; const n = counts[rm];
        const x = f.wall ? 30 + ((n * 23) % 50) : 15 + ((n * 29) % 70), y = f.wall ? 44 : f.floor ? 82 : 64 + ((n * 11) % 22);
        (rooms[rm] = rooms[rm] || {})[id] = { key, x, y };
      });
      await put("world", { rooms, storage: Object.fromEntries(storage.map(([id]) => [id, null])) });
      return null;
    }
    case "outfit": await put("av_" + p.uid, p.look); return null;
    case "hug": case "kiss": case "dance": await put("world", { moment: { type: r.type, by: r.by, ts: Date.now(), place: p.place } }); burst("hearts"); return null;
    case "cook": {
      const rc = RECIPES.find((x) => x.k === p.recipe);
      const pantry = { ...(w.pantry || {}) };
      if (rc.needs.some((k) => !(pantry[k] > 0))) return "We're missing groceries for this now 🛒";
      rc.needs.forEach((k) => (pantry[k] -= 1));
      await put("world", { pantry, cook: { recipe: rc.k, step: 0, turn: r.by, by: r.by, status: "cooking", ts: Date.now() } });
      return null;
    }
    case "ride": {
      const rd = RIDES.find((x) => x.k === p.ride);
      if (coinTotal() < rd.price) return "Not enough coins for this ride 🪙";
      await spend(rd.price, `${rd.n} ride`);
      const users = store.session.users;
      await put("outing", { ride: rd.k, stage: "arriving", stageAt: Date.now(), ts: Date.now(), ready: Object.fromEntries(users.map((u) => [u, false])) });
      return null;
    }
    case "movie": await put("outing", { movie: p.movie, ts: Date.now() }); return null;
    case "order": {
      if (coinTotal() < p.price) return "Not enough coins 🪙";
      await spend(p.price, p.n);
      await put("outing", { orders: { [newId()]: p.e }, ts: Date.now() });
      return null;
    }
    case "gohome": { const users = store.session.users; await put("outing", { stage: "ridehome", stageAt: Date.now(), ts: Date.now(), ready: Object.fromEntries(users.map((u) => [u, false])) }); return null; }
  }
  return null;
}

function Requests({ world }) {
  const { me, partner } = useMe();
  const reqs = Object.entries(world.requests || {}).filter(([, r]) => r && r.status === "pending" && Date.now() - r.ts < 24 * 3600e3).sort((a, b) => a[1].ts - b[1].ts);
  if (!reqs.length) return null;
  const decide = async (id, r, yes) => {
    if (yes) {
      const err = await runRequest(r);
      if (err) { toast(err, "🪙"); return; }
    }
    await put("world", { requests: { [id]: { status: yes ? "approved" : "declined", decidedAt: Date.now() } } },
      N(yes ? `✅ ${myNameForPartner()} said yes!` : `🙅 ${myNameForPartner()} said not now`, r.text, "/#life"));
    toast(yes ? "Done ✅" : "Declined");
  };
  return (
    <div className="requests">
      {reqs.map(([id, r]) => (
        <div key={id} className={"request" + (r.by === me ? " mine" : "")}>
          <span className="rq-e">{r.emoji}</span>
          <div className="grow"><b>{r.by === me ? "You asked" : `${partner?.name} is asking`}</b><span>{r.text}</span></div>
          {r.by === me
            ? <button className="btn xs plain" onClick={() => put("world", { requests: { [id]: { status: "cancelled" } } })}>Cancel</button>
            : (<><button className="btn xs plain" onClick={() => decide(id, r, false)}>Not now</button><button className="btn xs" onClick={() => decide(id, r, true)}>Yes 💞</button></>)}
        </div>
      ))}
    </div>
  );
}

export default function Life() {
  const { me, partnerId, my, partner } = useMe();
  const sim = useCol("sim");
  const world = sim.world || {};
  const myAv = sim["av_" + me];
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 3000); return () => clearInterval(t); }, []);
  // One-time move-in grant so you can afford your first home
  useEffect(() => { if (myAv && !world.granted) { put("world", { granted: true }); earn("life_grant", 800, "Welcome to your new life 🏡"); } }, [myAv, world.granted]);
  // Heartbeat so your partner can see you're in the Life tab
  useEffect(() => {
    const beat = () => document.visibilityState === "visible" && put("pos_" + me, { t: Date.now() });
    beat(); const iv = setInterval(beat, 20000); return () => clearInterval(iv);
  }, []);

  if (!myAv) return <AvatarStudio first />;
  if (!sim["av_" + partnerId]) return <WaitForPartner />;
  if (!world.house) return <Agent world={world} />;
  return <World world={world} sim={sim} />;
}

/* ================= Avatar studio ================= */
function AvatarStudio({ first, onDone, forUid }) {
  const { me, partner, my } = useMe();
  const who = forUid || me;
  const sim = useCol("sim");
  const [look, setLook] = useState({ ...DEFAULT_LOOK, ...(sim["av_" + who] || {}) });
  const closet = sim.world?.closet || {};
  const owned = CLOTHES.filter((c) => c.price === 0 || closet[c.k]);
  const save = async () => {
    if (who !== me) { await ask("outfit", { uid: who, look }, "Wear the outfit I picked for you 👗", "👗"); toast(`Sent to ${partner?.name} to approve 👗`); onDone?.(); return; }
    await put("av_" + who, look); toast(first ? "Looking good! 😍" : "Outfit saved"); onDone?.();
  };
  const set = (k, v) => setLook((l) => ({ ...l, [k]: v }));
  return (
    <div className={first ? "screen fade-in" : ""}>
      {first && <Header sub="Our life · step 1" title={<>Create your <em>avatar</em></>} />}
      {first && <p className="muted" style={{ fontWeight: 500, marginTop: -6, marginBottom: 12 }}>This is you in your shared world. {partner?.name} makes theirs on their phone.</p>}
      <div className="studio-stage"><Avatar look={look} size={120} pose="wave" /></div>
      <span className="label">Skin</span>
      <div className="swatches">{SKINS.map((c) => <button key={c} className={"swatch" + (look.skin === c ? " on" : "")} style={{ background: c }} onClick={() => set("skin", c)} />)}</div>
      <span className="label">Hair</span>
      <div className="row" style={{ flexWrap: "wrap", gap: 6 }}>{HAIR_STYLES.map((h) => <button key={h.k} className={"chip" + (look.style === h.k ? " acc" : "")} onClick={() => set("style", h.k)}>{h.l}</button>)}</div>
      <div className="swatches" style={{ marginTop: 10 }}>{HAIR_COLORS.map((c) => <button key={c} className={"swatch" + (look.hair === c ? " on" : "")} style={{ background: c }} onClick={() => set("hair", c)} />)}</div>
      <span className="label">Outfit {!first && "(buy more at the mall)"}</span>
      <div className="outfits">
        {owned.map((c) => {
          const on = c.slot === "dress" ? look.dress === c.k : !look.dress && look[c.slot] === c.k;
          return <button key={c.k} className={"outfit" + (on ? " on" : "")} onClick={() => setLook((l) => c.slot === "dress" ? { ...l, dress: l.dress === c.k ? null : c.k } : { ...l, dress: null, [c.slot]: c.k })}><i style={{ background: c.c }} />{c.n}</button>;
        })}
      </div>
      <span className="label">Shoes</span>
      <div className="swatches">{["#222222", "#FFFFFF", "#8B5E3C", "#C8102E", "#D4AF37", "#F9A8D4"].map((c) => <button key={c} className={"swatch" + (look.shoes === c ? " on" : "")} style={{ background: c }} onClick={() => set("shoes", c)} />)}</div>
      <button className="btn" style={{ marginTop: 20, marginBottom: 20 }} onClick={save}>{first ? "This is me ✨" : "Save outfit"}</button>
    </div>
  );
}

function WaitForPartner() {
  const { me, partner } = useMe();
  const sim = useCol("sim");
  return (
    <div className="screen fade-in">
      <Header sub="Our life" title={<>Waiting for <em>{partner?.name}</em></>} />
      <div className="studio-stage" style={{ height: 300 }}><div className="row" style={{ gap: 30, alignItems: "flex-end" }}><Avatar look={sim["av_" + me]} size={100} pose="wave" name="You" /><div className="ghost-av">?</div></div></div>
      <p className="muted center" style={{ fontWeight: 500, margin: "16px 0" }}>Your avatar is ready 😍 {partner?.name} needs to make theirs before you can choose a home together. Big decisions are made by both of you.</p>
      <button className="btn" onClick={() => { store.notify({ ...N(`🏡 ${myNameForPartner()} is waiting for you in Our Life`, "Create your avatar so you can pick a house together 💞", "/#life"), sticky: true }); toast(`Reminded ${partner?.name} 💌`); }}>Remind {partner?.name} 💌</button>
    </div>
  );
}

/* ================= Estate agent: choose a house together ================= */
function Agent({ world }) {
  const { me, partner } = useMe();
  const { total } = useCoins();
  const pending = Object.values(world.requests || {}).find((r) => r?.type === "house" && r.status === "pending");
  const propose = (h) => ask("house", { house: h.k }, `Buy the ${h.n} for ${h.price} coins`, "🏡");
  return (
    <div className="screen fade-in">
      <Header sub="Our life · step 2" title={<>Find our <em>home</em></>} right={<span className="coins-pill"><Coin size={20} />{total}</span>} />
      <Requests world={world} />
      <div className="lstage"><AgentBG /><div className="agent-person"><Avatar look={{ skin: SKINS[4], style: "fade", top: "suit", bottom: "trousers", hair: "#1A1210" }} size={64} pose="wave" /><div className="av-bubble static">Hi! I'm Tunde, your agent 🏠 Pick one and I'll ask {partner?.name} too.</div></div></div>
      <div className="col" style={{ marginTop: 12 }}>
        {HOUSES.map((h) => (
          <div key={h.k} className="card listing">
            <div className="listing-img" style={{ background: `linear-gradient(160deg, ${h.wall}, ${h.floor})` }}>{h.img}</div>
            <div className="grow">
              <b>{h.n}</b><div className="tiny muted">{h.area} · {h.beds} bed · {h.desc}</div>
              <div className="row" style={{ marginTop: 8 }}><span className="pill gold"><Coin size={13} /> {h.price}</span><div className="grow" /><button className="btn xs" disabled={!!pending} onClick={() => propose(h)}>{pending?.payload?.house === h.k ? "Asked ✓" : `Ask ${partner?.name}`}</button></div>
            </div>
          </div>
        ))}
      </div>
      <p className="tiny muted center" style={{ margin: "14px 0 20px", fontWeight: 500 }}>Nothing is bought until you both agree. One asks, the other says yes.</p>
    </div>
  );
}

/* ================= The world ================= */
function World({ world, sim }) {
  const { me, partnerId, my, partner } = useMe();
  const { total } = useCoins();
  const house = HOUSES.find((h) => h.k === world.house);
  const myPos = sim["pos_" + me] || {};
  const theirPos = sim["pos_" + partnerId] || {};
  const outing = sim.outing;
  const [place, setPlace] = useState(myPos.place?.split(":")[0] || "home");
  const [room, setRoom] = useState(myPos.place?.split(":")[1] || "living");
  const [dept, setDept] = useState("furniture");
  const [arrange, setArrange] = useState(false);
  const [sheet, setSheet] = useState(null);
  const placeKey = place === "home" ? `home:${room}` : `mall:${dept}`;
  const go = (p, r) => { setPlace(p); if (r) setRoom(r); put("pos_" + me, { place: p === "home" ? `home:${r || room}` : `mall:${dept}`, x: 50, y: 78, pose: "stand", t: Date.now() }); };
  useEffect(() => { put("pos_" + me, { place: placeKey, t: Date.now() }); }, [placeKey]);
  const together = live(theirPos) && theirPos.place === placeKey;
  const inOuting = outing && outing.stage !== "done" && outing.stage !== "declined" && Date.now() - (outing.ts || 0) < 6 * 3600e3;

  return (
    <div className="screen fade-in life">
      <div className="life-top">
        <Segmented value={place} onChange={(v) => (v === "out" ? setSheet("outing") : go(v))} options={[{ v: "home", l: "🏠 Home" }, { v: "mall", l: "🛍️ Mall" }, { v: "out", l: "🚗 Go out" }]} />
        <span className="mini-pill"><Coin size={14} />{total}</span>
      </div>
      <Requests world={world} />
      {inOuting ? <Outing outing={outing} sim={sim} /> : (<>
        {place === "home" && (
          <div className="room-tabs">{house.rooms.map((r) => <button key={r} className={"chip" + (room === r ? " on" : "")} onClick={() => go("home", r)}>{ROOMS[r].e} {ROOMS[r].n}</button>)}</div>
        )}
        {place === "mall" && (
          <div className="room-tabs">{[["furniture", "🛋️ Furniture"], ["decor", "🪴 Decor"], ["groceries", "🛒 Groceries"], ["fashion", "👗 Fashion"]].map(([k, l]) => <button key={k} className={"chip" + (dept === k ? " on" : "")} onClick={() => setDept(k)}>{l}</button>)}</div>
        )}
        <Stage world={world} sim={sim} house={house} place={place} room={room} dept={dept} placeKey={placeKey} together={together} arrange={arrange} onSheet={setSheet} />
        {place === "home" && <HomeBar world={world} room={room} arrange={arrange} setArrange={setArrange} onSheet={setSheet} together={together} />}
        {place === "mall" && <Mall world={world} dept={dept} />}
        {!together && <div className="banner" style={{ marginTop: 10 }}>💭 {partner?.name} isn't here right now.<button className="btn xs ghost" style={{ marginLeft: "auto" }} onClick={() => { store.notify(N(`🏠 ${myNameForPartner()} is waiting for you`, place === "home" ? `Come home, they're in the ${ROOMS[room].n.toLowerCase()} 🥺` : "Come shopping with them at the mall 🛍️", "/#life")); toast("Called them over 💌"); }}>Call over</button></div>}
      </>)}
      <SimChat />
      <Sheet open={sheet === "outing"} onClose={() => setSheet(null)} title="Where are we going?"><OutingPicker onPick={() => setSheet(null)} /></Sheet>
      <Sheet open={sheet === "dress"} onClose={() => setSheet(null)} full title="Wardrobe"><DressBoth onDone={() => setSheet(null)} /></Sheet>
      <Sheet open={sheet === "cook"} onClose={() => setSheet(null)} full title="Cook together"><Cooking world={world} /></Sheet>
      <Sheet open={sheet === "fridge"} onClose={() => setSheet(null)} title="Fridge & pantry">
        {Object.entries(world.pantry || {}).filter(([, n]) => n > 0).length ? <div className="shop-grid">{Object.entries(world.pantry || {}).filter(([, n]) => n > 0).map(([k, n]) => { const g = GROCERIES.find((x) => x.k === k); return <div key={k} className="shop-it"><span className="cnt">×{n}</span><span className="se">{g?.e}</span><span className="sn">{g?.n}</span></div>; })}</div> : <Empty emoji="🧊" title="The fridge is empty" text="Go grocery shopping at the mall together." />}
      </Sheet>
    </div>
  );
}

/* ----- The stage: background, furniture, avatars, tap to walk ----- */
function Stage({ world, sim, house, place, room, dept, placeKey, together, arrange, onSheet }) {
  const { me, partnerId, my, partner } = useMe();
  const ref = useRef();
  const myPos = sim["pos_" + me] || {};
  const theirPos = sim["pos_" + partnerId] || {};
  const msgs = useList("messages", (m) => m.sim && Date.now() - m.ts < 9000);
  const baby = useCol("baby").main;
  const moment = world.moment && Date.now() - world.moment.ts < 4000 && world.moment.place === placeKey ? world.moment : null;
  const items = place === "home" ? Object.entries(world.rooms?.[room] || {}).filter(([, v]) => v) : [];
  const lightsOff = place === "home" && world.lights?.[room] === false;
  const lampOn = items.some(([, it]) => (it.key === "lamp" || it.key === "candles") && world.lit?.[it.key]);
  const drag = useRef(null);

  const walk = (e) => {
    if (arrange || drag.current) return;
    const r = ref.current.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 100, y = ((e.clientY - r.top) / r.height) * 100;
    if (y < 58) return;
    haptic(8);
    put("pos_" + me, { place: placeKey, x: Math.max(8, Math.min(92, x)), y: Math.min(95, y), pose: "walk", face: x < (myPos.x ?? 50) ? -1 : 1, t: Date.now() });
    setTimeout(() => put("pos_" + me, { pose: "stand", t: Date.now() }), 1300);
  };
  const itemDown = (e, id, it) => {
    e.stopPropagation();
    if (!arrange) return useItem(it);
    drag.current = { id, it }; e.currentTarget.setPointerCapture(e.pointerId);
  };
  const itemMove = (e) => {
    if (!drag.current) return;
    const r = ref.current.getBoundingClientRect();
    const el = e.currentTarget; el.style.left = ((e.clientX - r.left) / r.width) * 100 + "%"; el.style.top = ((e.clientY - r.top) / r.height) * 100 + "%";
  };
  const itemUp = (e) => {
    if (!drag.current) return;
    const r = ref.current.getBoundingClientRect();
    const { id } = drag.current; drag.current = null;
    put("world", { rooms: { [room]: { [id]: { x: Math.max(5, Math.min(95, ((e.clientX - r.left) / r.width) * 100)), y: Math.max(30, Math.min(96, ((e.clientY - r.top) / r.height) * 100)) } } } });
  };
  const useItem = (it) => {
    const f = FMAP[it.key]; if (!f?.act) return;
    const near = { x: Math.max(8, Math.min(92, it.x + (Math.random() < 0.5 ? -10 : 10))), y: Math.min(95, it.y + 4) };
    const chore = (k, label, coins) => { if (world.chores?.[k] === todayKey()) return toast(`Already done today ✨`); put("world", { chores: { [k]: todayKey() } }, N(`✨ ${myNameForPartner()} ${label}`, "Look at them being domestic 🥹", "/#life")); earn(`chore_${k}_${todayKey()}`, coins, label); };
    switch (f.act) {
      case "sit": put("pos_" + me, { ...near, x: it.x + (together && Math.abs((theirPos.x || 0) - it.x) < 8 ? 9 : -4), y: it.y + 2, place: placeKey, pose: "sit", t: Date.now() }); break;
      case "bed": put("pos_" + me, { ...near, place: placeKey, pose: "sleep", t: Date.now() }); chore("bed", "made the bed 🛏️", 3); break;
      case "tv": put("world", { tv: !world.tv }); break;
      case "music": put("world", { music: !world.music }); break;
      case "lamp": case "candles": put("world", { lit: { [it.key]: !world.lit?.[it.key] } }); break;
      case "water": chore("plant", "watered the plant 🪴", 3); break;
      case "trash": chore("trash", "took out the trash 🗑️", 3); break;
      case "wardrobe": onSheet("dress"); break;
      case "fridge": onSheet("fridge"); break;
      case "cook": onSheet("cook"); break;
      case "crib": nav.go("baby"); break;
    }
  };
  const bubble = (uid) => { const m = msgs.filter((x) => x.by === uid).slice(-1)[0]; if (!m) return null; return m.type === "voice" ? <button onClick={() => new Audio(m.media).play()}>🎙️ ▶ voice note</button> : m.text; };
  const depth = (y) => 0.72 + ((Math.max(58, y) - 58) / 40) * 0.42;
  const avatarAt = (uid, pos, look, name) => {
    let pose = pos.pose || "stand", x = pos.x ?? (uid === me ? 40 : 62), y = pos.y ?? 80, face = pos.face || 1;
    if (moment) {
      const mid = ((sim["pos_" + me]?.x ?? 40) + (sim["pos_" + partnerId]?.x ?? 62)) / 2;
      const left = uid === moment.by;
      x = mid + (left ? -6 : 6); face = left ? 1 : -1; pose = moment.type === "kiss" ? "kiss" : moment.type === "dance" ? "dance" : "hug";
    }
    return (
      <div key={uid} className="actor" style={{ left: x + "%", top: y + "%", transform: `translate(-50%,-100%) scale(${depth(y)})`, zIndex: Math.round(y) }}>
        <Avatar look={look} pose={pose} size={58} face={face} name={name} bubble={bubble(uid)} />
      </div>
    );
  };
  return (
    <div className={"lstage" + (lightsOff ? (lampOn ? " dim" : " dark") : "") + (isNight() && place === "home" ? " night" : "")} ref={ref} onClick={walk}>
      {place === "home" ? <RoomBG house={house} room={room} /> : <MallBG dept={dept} />}
      {items.map(([id, it]) => {
        const f = FMAP[it.key]; if (!f) return null;
        return (
          <div key={id} className={"furn" + (arrange ? " edit" : "") + (f.act ? " act" : "") + (f.floor ? " floor" : "")} style={{ left: it.x + "%", top: it.y + "%", fontSize: f.size * 34, zIndex: f.floor ? 1 : Math.round(it.y) - 1 }}
            onPointerDown={(e) => itemDown(e, id, it)} onPointerMove={itemMove} onPointerUp={itemUp} onClick={(e) => e.stopPropagation()}>
            <span className={it.key === "tv" && world.tv ? "tv-on" : ""}>{f.e}</span>
            {it.key === "crib" && baby && <div className="crib-baby"><BabySVG baby={baby} mood={moodOf(baby)} size={44} /></div>}
            {it.key === "plant" && world.chores?.plant === todayKey() && <i className="spark">💧</i>}
            {it.key === "speaker" && world.music && <i className="notes-fly">♪ ♫</i>}
            {(it.key === "lamp" || it.key === "candles") && world.lit?.[it.key] && <i className="glow" />}
          </div>
        );
      })}
      {place === "mall" && <div className="furn" style={{ left: "70%", top: "88%", fontSize: 54, zIndex: 80 }}>🛒</div>}
      {avatarAt(me, { ...myPos, ...(myPos.place === placeKey ? {} : { x: 40, y: 80, pose: "stand" }) }, sim["av_" + me], "You")}
      {together && avatarAt(partnerId, theirPos, sim["av_" + partnerId], partner?.name)}
      {moment && <div className="moment">{moment.type === "kiss" ? "💋" : moment.type === "dance" ? "🎶" : "💞"}</div>}
      {place === "home" && <button className="light-switch" onClick={(e) => { e.stopPropagation(); put("world", { lights: { [room]: lightsOff } }); haptic(10); }} aria-label="Light switch">{lightsOff ? "🌑" : "💡"}</button>}
      {items.length === 0 && place === "home" && <div className="stage-empty">This room is empty. Shop at the mall, then tap "Set up everything" ✨</div>}
    </div>
  );
}

function HomeBar({ world, room, arrange, setArrange, onSheet, together }) {
  const { me, partnerId, partner } = useMe();
  const storage = Object.entries(world.storage || {}).filter(([, v]) => v);

  const act = (type) => {
    if (type === "sit" || type === "stand" || type === "wave" || type === "dance") return put("pos_" + me, { pose: type, t: Date.now() });
    if (!together) { store.notify(N(`${type === "kiss" ? "😘" : "🤗"} ${myNameForPartner()} wants a ${type}`, "Come to Our Life, they're waiting 🏠", "/#life")); return toast(`${partner?.name} isn't here. We let them know 💌`); }
    ask(type, { place: store.docs.sim?.["pos_" + me]?.place }, type === "kiss" ? "Can I have a kiss? 😘" : "Come here, I want a hug 🤗", type === "kiss" ? "😘" : "🤗");
    toast(`Asked ${partner?.name} 💞`); haptic(20);
  };
  return (
    <div className="home-bar">
      <div className="acts">
        {[["wave", "👋"], ["dance", "💃"], ["sit", "🪑"], ["stand", "🧍"], ["hug", "🤗"], ["kiss", "😘"]].map(([k, e]) => <button key={k} onClick={() => act(k)}><span>{e}</span>{k}</button>)}
      </div>
      <div className="row" style={{ gap: 8, marginTop: 8 }}>
        <button className={"btn xs " + (arrange ? "" : "plain")} onClick={() => setArrange(!arrange)}>{arrange ? "✓ Done arranging" : "✋ Arrange furniture"}</button>
        {storage.length > 0 && <button className="btn xs" onClick={() => ask("setup", {}, `Set up the ${storage.length} new thing${storage.length === 1 ? "" : "s"} in our home`, "✨")}>✨ Set up everything ({storage.length})</button>}
        <button className="btn xs plain" onClick={() => onSheet("dress")}>👗 Wardrobe</button>
      </div>
      <p className="tiny muted" style={{ marginTop: 8, fontWeight: 500 }}>Tap the floor to walk. Tap furniture to use it: sit, watch TV, make the bed, cook, water the plant, open the crib. 💡 switches the lights.</p>
    </div>
  );
}

/* ----- Mall with a shared live cart ----- */
function Mall({ world, dept }) {
  const { me, partnerId, partner } = useMe();
  const { total } = useCoins();
  const [open, setOpen] = useState(false);
  const cart = Object.entries(world.cart || {}).filter(([, v]) => v);
  const items = dept === "groceries" ? GROCERIES.map((g) => ({ ...g, kind: "grocery" })) : dept === "fashion" ? CLOTHES.filter((c) => c.price > 0).map((c) => ({ ...c, e: "👕", kind: "clothes" })) : FURNITURE.filter((f) => f.dept === dept).map((f) => ({ ...f, kind: "furniture" }));
  const add = (it) => { haptic(10); put("world", { cart: { [newId()]: { key: it.k, kind: it.kind, by: me, ts: Date.now() } } }); toast(`${it.n} added to our cart 🛒`); };
  const lookup = (c) => (c.kind === "grocery" ? GROCERIES : c.kind === "clothes" ? CLOTHES : FURNITURE).find((x) => x.k === c.key);
  const sum = cart.reduce((a, [, c]) => a + (lookup(c)?.price || 0), 0);

  return (
    <>
      <div className="mall-grid">
        {items.map((it) => (
          <button key={it.k} className="shop-it" onClick={() => add(it)}>
            <span className="se">{it.kind === "clothes" ? <i className="cloth" style={{ background: it.c }} /> : it.e}</span>
            <span className="sn">{it.n}</span>
            <span className="sp"><Coin size={13} />{it.price}</span>
          </button>
        ))}
      </div>
      <Portal><button className="cart-bar" onClick={() => setOpen(true)}>🛒 Our cart · {cart.length} item{cart.length === 1 ? "" : "s"} <b><Coin size={14} /> {sum}</b></button></Portal>
      <Sheet open={open} onClose={() => setOpen(false)} title="Our cart">
        {cart.length === 0 ? <Empty emoji="🛒" title="The cart is empty" text="Add things together. You both see the same cart live." /> : (
          <div className="list">
            {cart.map(([id, c]) => { const it = lookup(c); return (
              <div key={id} className="li"><span style={{ fontSize: 22 }}>{c.kind === "clothes" ? "👕" : it?.e}</span><span className="grow">{it?.n}<div className="tiny muted">added by {c.by === me ? "you" : partner?.name}</div></span><span className="val"><Coin size={13} />{it?.price}</span><button onClick={() => put("world", { cart: { [id]: null } })} aria-label="Remove"><Icon name="close" size={16} /></button></div>
            ); })}
          </div>
        )}
        {cart.length > 0 && <button className="btn" style={{ marginTop: 14 }} onClick={() => { ask("checkout", { ids: cart.map(([id]) => id), sum }, `Buy our cart: ${cart.length} item${cart.length === 1 ? "" : "s"} for ${sum} coins`, "🛍️"); setOpen(false); toast(`Asked ${partner?.name} to approve 🛍️`); }}>Ask {partner?.name} to buy it ({sum} coins)</button>}
      </Sheet>
    </>
  );
}

/* ----- Dress up: yourself or your partner ----- */
function DressBoth({ onDone }) {
  const { me, partnerId, partner } = useMe();
  const [who, setWho] = useState(me);
  return (<>
    <Segmented value={who} onChange={setWho} options={[{ v: me, l: "Dress me" }, { v: partnerId, l: `Dress ${partner?.name}` }]} />
    <div style={{ marginTop: 10 }}><AvatarStudio key={who} forUid={who} onDone={onDone} /></div>
  </>);
}

/* ----- Cooking together, taking turns on each step ----- */
function Cooking({ world }) {
  const { me, partnerId, partner } = useMe();
  const c = world.cook && world.cook.status !== "eaten" ? world.cook : null;
  const pantry = world.pantry || {};
  const start = (r) => {
    const missing = r.needs.filter((k) => !(pantry[k] > 0));
    if (missing.length) return toast(`We need ${missing.map((k) => GROCERIES.find((g) => g.k === k)?.n).join(", ")}. Get them at the mall 🛒`);
    ask("cook", { recipe: r.k }, `Cook ${r.n} together (uses our groceries)`, r.e); toast(`Asked ${partner?.name} to cook with you 🍳`);
  };
  if (!c) return (<>
    <p className="muted" style={{ fontWeight: 500, marginBottom: 12 }}>Pick a recipe. You take turns doing each step, live.</p>
    <div className="col">{RECIPES.map((r) => { const ok = r.needs.every((k) => pantry[k] > 0); return (
      <button key={r.k} className="env-card" onClick={() => start(r)}>
        <div className="env-ic">{r.e}</div>
        <div className="grow"><b>{r.n}</b><div className="tiny muted">{r.needs.map((k) => GROCERIES.find((g) => g.k === k)?.e).join(" ")} {ok ? "· ready to cook" : "· missing groceries"}</div></div>
        <Icon name="right" />
      </button>); })}</div>
  </>);
  const r = RECIPES.find((x) => x.k === c.recipe);
  const done = c.step >= r.steps.length;
  const doStep = () => { haptic(20); put("world", { cook: { step: c.step + 1, turn: c.turn === me ? partnerId : me, status: c.step + 1 >= r.steps.length ? "ready" : "cooking" } }, c.step + 1 >= r.steps.length ? N(`🍽️ ${r.n} is ready!`, "Come eat together 🥰", "/#life") : N(`🍳 Your turn in the kitchen`, r.steps[c.step + 1], "/#life")); };
  const eat = () => { put("world", { cook: { status: "eaten" } }); earn(`cook_${todayKey()}`, 15, `Cooked ${r.n} together`); burst("hearts"); };
  return (
    <div className="center">
      <div style={{ fontSize: 80 }} className={done ? "" : "stir"}>{done ? r.e : "🍳"}</div>
      <h3 className="display" style={{ fontSize: 22 }}>{r.n}</h3>
      <div className="col" style={{ textAlign: "left", marginTop: 12 }}>
        {r.steps.map((s, i) => <div key={i} className={"cook-step" + (i < c.step ? " done" : i === c.step ? " now" : "")}><span>{i < c.step ? "✓" : i + 1}</span>{s}</div>)}
      </div>
      {done ? <button className="btn" style={{ marginTop: 16 }} onClick={eat}>Eat together 🍽️</button>
        : c.turn === me ? <button className="btn" style={{ marginTop: 16 }} onClick={doStep}>Do it: {r.steps[c.step]}</button>
        : <div className="watching" style={{ marginTop: 16 }}><span className="wdot" /> {partner?.name}'s turn: {r.steps[c.step]}</div>}
    </div>
  );
}

/* ================= Outings: dress → ride → drive → venue → home ================= */
function OutingPicker({ onPick }) {
  const { me, partner } = useMe();
  const pick = (o) => { put("outing", { id: newId(), type: o.k, by: me, stage: "invite", ready: {}, orders: {}, ride: null, movie: null, ts: Date.now(), stageAt: Date.now() }, { ...N(`${o.e} ${myNameForPartner()} wants to go on a ${o.n.toLowerCase()}!`, "Tap to say yes and get dressed 👗", "/#life"), sticky: true }); onPick(); };
  return <div className="col">{OUTINGS.map((o) => <button key={o.k} className="env-card" onClick={() => pick(o)}><div className="env-ic">{o.e}</div><div className="grow"><b>{o.n}</b><div className="tiny muted">{o.desc}</div></div><Icon name="right" /></button>)}</div>;
}

function Outing({ outing, sim }) {
  const { me, partnerId, my, partner } = useMe();
  const { total } = useCoins();
  const o = OUTINGS.find((x) => x.k === outing.type);
  const ready = outing.ready || {};
  const both = ready[me] && ready[partnerId];
  const set = (patch, notify) => put("outing", { ...patch, ts: Date.now() }, notify);
  const advance = (stage) => set({ stage, ready: { [me]: false, [partnerId]: false }, stageAt: Date.now() });
  const [dress, setDress] = useState(false);
  const [menu, setMenu] = useState(false);
  // auto-advance stages once both are ready / the drive is over
  useEffect(() => {
    if (outing.stage === "dress" && both) advance("ride");
    if (outing.stage === "arriving" && both) advance("drive");
    if (outing.stage === "drive" && Date.now() - outing.stageAt > DRIVE_MS) advance("venue");
    if (outing.stage === "drivehome" && Date.now() - outing.stageAt > DRIVE_MS) { set({ stage: "done" }); earn(`date_${todayKey()}`, 20, `${o.n} together 💞`); put("pos_" + me, { place: "home:living", x: 40, y: 80, pose: "stand", t: Date.now() }); }
  });
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(t); }, []);
  const look = (uid) => sim["av_" + uid];
  const orders = Object.values(outing.orders || {});
  const seated = (pose = "sit") => (
    <div className="seated">
      <Avatar look={look(me)} pose={pose} size={64} face={1} name="You" />
      <Avatar look={look(partnerId)} pose={pose} size={64} face={-1} name={partner?.name} />
      {orders.length > 0 && <div className="table-food">{orders.map((x, i) => <span key={i}>{x}</span>)}</div>}
    </div>
  );
  const stageAct = (type) => { set({ moment: { type, by: me, ts: Date.now() } }, N(type === "kiss" ? `😘 ${myNameForPartner()} kissed you` : type === "cheers" ? `🥂 ${myNameForPartner()} says cheers` : `🤗 ${myNameForPartner()} hugged you`, `On your ${o.n.toLowerCase()}`, "/#life")); burst("hearts"); };
  const wm = store.docs.sim?.world?.moment;
  const moment = (outing.moment && Date.now() - outing.moment.ts < 3500 ? outing.moment : null) || (wm && Date.now() - wm.ts < 3500 && !wm.place ? wm : null);

  if (outing.stage === "invite") return (
    <div className="card center" style={{ marginTop: 12 }}>
      <div style={{ fontSize: 60 }}>{o.e}</div>
      <h3 className="display" style={{ fontSize: 22 }}>{o.n}</h3>
      <p className="muted" style={{ fontWeight: 500, margin: "6px 0 14px" }}>{outing.by === me ? `Waiting for ${partner?.name} to say yes…` : `${partner?.name} wants to take you out 🥰`}</p>
      {outing.by !== me ? <div className="row"><button className="btn grow" onClick={() => advance("dress")}>Yes! Let's go 💃</button><button className="btn plain" style={{ width: 110 }} onClick={() => set({ stage: "declined" }, N(`😢 ${myNameForPartner()} can't go right now`, "Maybe later 💗", "/#life"))}>Not now</button></div>
        : <button className="btn plain" onClick={() => set({ stage: "declined" })}>Cancel</button>}
    </div>
  );
  if (outing.stage === "dress") return (
    <div style={{ marginTop: 10 }}>
      <div className="card center">
        <div className="eyebrow" style={{ justifyContent: "center" }}>Step 1 · Get dressed</div>
        <div className="dress-pair"><Avatar look={look(me)} size={80} name="You" /><Avatar look={look(partnerId)} size={80} face={-1} name={partner?.name} /></div>
        <button className="btn plain" onClick={() => setDress(true)}>👗 Open wardrobe (dress yourself or {partner?.name})</button>
        <button className="btn" style={{ marginTop: 10 }} disabled={ready[me]} onClick={() => set({ ready: { [me]: true } })}>{ready[me] ? `Ready ✓ waiting for ${partner?.name}` : "I'm ready ✨"}</button>
        <p className="tiny muted" style={{ marginTop: 8 }}>{ready[partnerId] ? `${partner?.name} is ready 💅` : `${partner?.name} is still getting ready…`}</p>
      </div>
      <Sheet open={dress} onClose={() => setDress(false)} full title="Wardrobe"><DressBoth onDone={() => setDress(false)} /></Sheet>
    </div>
  );
  if (outing.stage === "ride") return (
    <div className="card" style={{ marginTop: 10 }}>
      <div className="eyebrow">Step 2 · Order a ride</div>
      <div className="col" style={{ marginTop: 10 }}>
        {RIDES.map((r) => <button key={r.k} className="env-card" onClick={() => { ask("ride", { ride: r.k }, `Book a ${r.n.toLowerCase()} for ${r.price} coins`, r.e); toast(`Asked ${partner?.name} 🚗`); }}><div className="env-ic" style={{ background: r.color + "33" }}>{r.e}</div><div className="grow"><b>{r.n}</b><div className="tiny muted">{r.eta} away</div></div><span className="pill gold"><Coin size={12} />{r.price}</span></button>)}
      </div>
    </div>
  );
  const ride = RIDES.find((r) => r.k === outing.ride);
  if (outing.stage === "arriving") return (
    <div style={{ marginTop: 10 }}>
      <div className="lstage"><RoadBG moving={false} /><div className="car-wrap arrive"><Car ride={ride} /></div>
        <div className="curb"><Avatar look={look(me)} size={50} name="You" /><Avatar look={look(partnerId)} size={50} face={-1} name={partner?.name} /></div></div>
      <button className="btn" style={{ marginTop: 10 }} disabled={ready[me]} onClick={() => set({ ready: { [me]: true } })}>{ready[me] ? `In the car ✓ waiting for ${partner?.name}` : "Get in the car 🚗"}</button>
    </div>
  );
  if (outing.stage === "drive" || outing.stage === "drivehome") {
    const left = Math.max(0, Math.ceil((DRIVE_MS - (Date.now() - outing.stageAt)) / 1000));
    return (
      <div style={{ marginTop: 10 }}>
        <div className="lstage"><RoadBG /><div className="car-wrap drive"><Car ride={ride}><span className="head"><Avatar look={look(me)} size={34} /></span><span className="head"><Avatar look={look(partnerId)} size={34} face={-1} /></span></Car></div></div>
        <p className="center" style={{ fontWeight: 600, marginTop: 10 }}>{outing.stage === "drive" ? `On the way to the ${o.venue === "park" ? "park" : o.venue}…` : "Heading home…"} {left}s 🎶</p>
      </div>
    );
  }
  if (outing.stage === "venue") {
    const m = MOVIES.find((x) => x.k === outing.movie);
    return (
      <div style={{ marginTop: 10 }}>
        <div className="lstage venue">
          <VenueBG venue={o.venue} movie={m} />
          {seated(o.venue === "beach" ? (moment ? "hug" : "stand") : "sit")}
          {moment && <div className="moment">{moment.type === "kiss" ? "💋" : moment.type === "cheers" ? "🥂" : "💞"}</div>}
        </div>
        {o.venue === "cinema" && !m && <div className="row" style={{ flexWrap: "wrap", gap: 6, marginTop: 10 }}>{MOVIES.map((mv) => <button key={mv.k} className="chip" onClick={() => { ask("movie", { movie: mv.k }, `Watch "${mv.n}" (${mv.g})`, "🎬"); toast(`Asked ${partner?.name} 🎬`); }}>🎬 {mv.n}</button>)}</div>}
        <div className="acts" style={{ marginTop: 10 }}>
          <button onClick={() => setMenu(true)}><span>🧾</span>order</button>
          <button onClick={() => { ask("hug", {}, "Come here, I want a hug 🤗", "🤗"); toast(`Asked ${partner?.name} 🤗`); }}><span>🤗</span>hug</button>
          <button onClick={() => { ask("kiss", {}, "Can I have a kiss? 😘", "😘"); toast(`Asked ${partner?.name} 😘`); }}><span>😘</span>kiss</button>
          <button onClick={() => stageAct("cheers")}><span>🥂</span>cheers</button>
          <button onClick={() => { ask("gohome", {}, "Head home now?", "🏠"); toast(`Asked ${partner?.name} 🏠`); }}><span>🏠</span>go home</button>
        </div>
        <Sheet open={menu} onClose={() => setMenu(false)} title="Menu">
          <div className="shop-grid">{(MENU[o.venue] || []).map((it) => <button key={it.k} className="shop-it" onClick={() => { ask("order", { e: it.e, n: it.n, price: it.price }, `Order ${it.n} for ${it.price} coins`, it.e); setMenu(false); toast(`Asked ${partner?.name} ${it.e}`); }}><span className="se">{it.e}</span><span className="sn">{it.n}</span><span className="sp"><Coin size={13} />{it.price}</span></button>)}</div>
        </Sheet>
      </div>
    );
  }
  if (outing.stage === "ridehome") return (
    <div className="card center" style={{ marginTop: 10 }}>
      <div style={{ fontSize: 50 }}>🚗</div>
      <p style={{ fontWeight: 600, margin: "8px 0 14px" }}>Your ride home is here</p>
      <button className="btn" disabled={ready[me]} onClick={() => { const r = { ...ready, [me]: true }; set({ ready: { [me]: true } }); if (r[partnerId]) advance("drivehome"); }}>{ready[me] ? `Waiting for ${partner?.name}…` : "Get in 🚗"}</button>
      {ready[me] && ready[partnerId] && <button className="btn plain" style={{ marginTop: 8 }} onClick={() => advance("drivehome")}>Drive</button>}
    </div>
  );
  return null;
}

/* ----- Talk: text & voice notes show as bubbles over your avatars ----- */
function SimChat() {
  const [t, setT] = useState("");
  const [rec, setRec] = useState(null);
  const send = async (doc, preview) => { await store.put("messages", newId(), { ...doc, sim: true, ts: Date.now() }, { notify: { ...N(`🏠 ${myNameForPartner()}`, preview, "/#life"), feed: false } }); markActive(); };
  const sendText = () => { if (!t.trim()) return; send({ type: "text", text: t.trim() }, t.trim()); setT(""); };
  const startRec = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const type = ["audio/mp4", "audio/webm;codecs=opus", "audio/webm"].find((x) => window.MediaRecorder?.isTypeSupported?.(x)) || "";
      const mr = new MediaRecorder(stream, type ? { mimeType: type } : undefined); const chunks = [];
      mr.ondataavailable = (e) => e.data.size && chunks.push(e.data); mr.start();
      setRec({ mr, stream, chunks, t0: Date.now(), type: mr.mimeType || type || "audio/webm" });
    } catch { toast("Microphone access is needed for voice notes", "🎙️"); }
  };
  const stopRec = async () => {
    const r = rec; if (!r) return; setRec(null);
    await new Promise((res) => { r.mr.onstop = res; r.mr.stop(); }); r.stream.getTracks().forEach((x) => x.stop());
    const dur = Math.round((Date.now() - r.t0) / 1000); if (dur < 1) return;
    const url = await store.upload(new Blob(r.chunks, { type: r.type.split(";")[0] }));
    send({ type: "voice", media: url, dur }, `🎙️ Voice note (${dur}s)`);
  };
  return (
    <Portal><div className="sim-chat">
      {rec ? <div className="rec" style={{ flex: 1 }}><i /> Recording… tap send</div>
        : <input className="field" value={t} onChange={(e) => setT(e.target.value)} placeholder="Say something… (shows above your head)" onKeyDown={(e) => e.key === "Enter" && sendText()} />}
      {t.trim() ? <button className="icon-btn acc" onClick={sendText} aria-label="Send"><Icon name="send" /></button>
        : <button className={"icon-btn" + (rec ? " acc" : "")} onClick={rec ? stopRec : startRec} aria-label={rec ? "Send voice note" : "Record voice note"}><Icon name={rec ? "send" : "mic"} /></button>}
    </div></Portal>
  );
}
