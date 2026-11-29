import React, { useEffect, useMemo, useState } from "react";
import { store, useMe, useCol, timeAgo, DEMO } from "../lib/store";
import { Icon, Avatar, Header, Sheet, Coin, toast, burst, haptic, Segmented, Empty } from "../ui";
import { BabySVG, SKINS, HAIRS, HAIR_STYLES, ONESIES, STAGES, STATS, SHOP, statValue, stageOf, moodOf } from "../Baby";
import { useCoins, spend, earn, myNameForPartner, N, markActive } from "../lib/love";
import { babySounds, parentWord, isMuted, setMuted, stopSound } from "../lib/babySound";

const TURN_GRACE = 6 * 3600e3;
const SLEEP_MS = DEMO ? 60e3 : 90 * 60e3;

export default function Nursery() {
  const baby = useCol("baby").main;
  if (!baby) return <BabyQuiz />;
  return <Room baby={baby} />;
}

function Room({ baby }) {
  const { me, partnerId, my, partner } = useMe();
  const { total } = useCoins();
  const [action, setAction] = useState(null);
  const [say, setSay] = useState(null);
  const [feedOpen, setFeedOpen] = useState(false);
  const [shop, setShop] = useState(null);
  const [things, setThings] = useState(null);
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 15000); return () => clearInterval(t); }, []);
  const now = Date.now();
  const mood = moodOf(baby, now);
  const stage = stageOf(baby.xp);
  const next = STAGES[stage + 1];
  const prog = next ? ((baby.xp - STAGES[stage].xp) / (next.xp - STAGES[stage].xp)) * 100 : 100;
  const P = { [me]: my, [partnerId]: partner };
  const he = baby.gender === "girl" ? "her" : "him";
  const sleeping = baby.sleepUntil > now;

  // stage-up celebration (per device)
  useEffect(() => {
    let seen = 0; try { seen = Number(localStorage.getItem("lb_stage") || 0); } catch {}
    if (stage > seen) { try { localStorage.setItem("lb_stage", stage); } catch {} if (seen || stage) { burst("confetti"); toast(`${baby.name} grew into a ${STAGES[stage].name}!`, "🎉"); } }
  }, [stage]);

  const lines = useMemo(() => {
    const v = Object.fromEntries(Object.keys(STATS).map((k) => [k, statValue(baby, k, now)]));
    if (sleeping) return ["zzz… 💤"];
    if (v.hunger < 30) return ["I'm hungwy 🥺🍼", "Tummy rumbly…"];
    if (v.clean < 30) return ["Bath time? 🛁", "I'm a bit stinky 🙈"];
    if (v.energy < 25) return ["So sleepy… 🥱"];
    if (v.fun < 30) return ["Play with me! 🧸", "I'm bored 😩"];
    return [`I love ${my.name} & ${partner?.name}! 💕`, "Hehe 😆", "Again! Again!", `Where's ${partner?.name}? 👀`, "Goo goo ga ga 🍼", "You're the best 🥰"];
  }, [mood, sleeping, baby.updatedAt]);

  const flash = (a, line) => { setAction(a); setSay(line || null); haptic(25); setTimeout(() => { setAction(null); setSay(null); }, 2200); };
  const log = (txt) => [{ t: Date.now(), by: me, txt }, ...(baby.log || [])].slice(0, 25);
  const can = (kind) => {
    const t = baby.turn?.[kind];
    if (!t || t === me) return true;
    return Date.now() - (baby.turnAt?.[kind] || 0) > TURN_GRACE;
  };
  const blocked = (kind, verb) => {
    toast(`It's ${partner?.name}'s turn to ${verb} ${baby.name}`, kind === "feed" ? "🍼" : "🛁");
    store.notify(N(`${kind === "feed" ? "🍼" : "🛁"} ${baby.name} needs you`, `It's your turn to ${verb} ${he}! ${myNameForPartner()} is waiting 👀`, "/#baby"));
  };

  const feed = async (item) => {
    setFeedOpen(false);
    const owned = baby.pantry?.[item.k] || 0;
    if (!owned) { if (total < item.price) return toast("Not enough coins, play a game to earn more!", "🪙"); await spend(item.price, `${item.n} for ${baby.name}`); }
    const h = statValue(baby, "hunger"), f = statValue(baby, "fun");
    await store.put("baby", "main", {
      stats: { hunger: { v: Math.min(100, h + item.hunger), t: Date.now() }, ...(item.fun ? { fun: { v: Math.min(100, f + item.fun), t: Date.now() } } : {}) },
      pantry: { [item.k]: Math.max(0, owned - 1) }, xp: (baby.xp || 0) + 12,
      turn: { feed: partnerId }, turnAt: { feed: Date.now() }, log: log(`fed ${he} ${item.e}`),
    }, { merge: true, notify: N(`🍼 ${myNameForPartner()} fed ${baby.name} ${item.e}`, "Next feeding is yours, parent 😌", "/#baby") });
    markActive();
    const pw = parentWord(my, 0);
    flash("eat", `Yum yum! ${pw}! 😋`);
    babySounds.eat(pw);
  };
  const bathe = async () => {
    if (!can("bath")) return blocked("bath", "bathe");
    await store.put("baby", "main", { stats: { clean: { v: 100, t: Date.now() } }, xp: (baby.xp || 0) + 14, turn: { bath: partnerId }, turnAt: { bath: Date.now() }, log: log("gave a bath 🛁") }, { merge: true, notify: N(`🛁 ${myNameForPartner()} bathed ${baby.name}`, `So fresh and clean ✨ Next bath is yours!`, "/#baby") });
    markActive();
    flash("bath", "Bubbles!! 🫧");
    babySounds.bath();
  };
  const play = async () => {
    if (sleeping) return toast(`Shh… ${baby.name} is sleeping`, "🤫");
    const f = statValue(baby, "fun"), e = statValue(baby, "energy");
    await store.put("baby", "main", { stats: { fun: { v: Math.min(100, f + 25), t: Date.now() }, energy: { v: Math.max(0, e - 8), t: Date.now() } }, xp: (baby.xp || 0) + 6, log: log("played peekaboo 🧸") }, { merge: true });
    markActive();
    flash("play", "Hehehe 😆");
    babySounds.play();
  };
  const sleep = async () => {
    if (sleeping) {
      await store.put("baby", "main", { sleepUntil: 0, stats: { energy: { v: statValue(baby, "energy"), t: Date.now() } }, log: log("woke them up ☀️") }, { merge: true });
      return flash(null, "Good morning! ☀️");
    }
    babySounds.sleep();
    await store.put("baby", "main", { sleepUntil: Date.now() + SLEEP_MS, stats: { energy: { v: statValue(baby, "energy"), t: Date.now() } }, xp: (baby.xp || 0) + 5, log: log("sang a lullaby 🌙") }, { merge: true, notify: N(`🌙 ${baby.name} is asleep`, `${myNameForPartner()} sang a lullaby. Keep it down 🤫`, "/#baby") });
    markActive();
  };
  const love = () => {
    if (sleeping) { flash(null, "Shhh… 😴"); return; }
    if (mood === "cry" || mood === "sad") { babySounds.cry(); flash(null, "Waaah 😭 I need something!"); return; }
    const r = Math.random();
    if (r < 0.25) { const w = parentWord(my, 0); flash("love", `${w}! ${w}! 🥰`); babySounds.call(w); }
    else { flash("love", lines[Math.floor(Math.random() * lines.length)]); r < 0.75 ? babySounds.giggle() : babySounds.coo(); }
  };
  const [muted, setMute] = useState(isMuted());
  // She makes little noises by herself while you're in the room, and cries when something's wrong
  useEffect(() => {
    if (mood === "cry") babySounds.cry();
    const t = setInterval(() => {
      if (document.visibilityState !== "visible" || isMuted() || baby.sleepUntil > Date.now()) return;
      const m = moodOf(baby);
      if (m === "cry") return babySounds.cry();
      const r = Math.random();
      if (r < 0.35) babySounds.coo();
      else if (r < 0.5) { const who = Math.random() < 0.5 ? my : partner; const w = parentWord(who, who === my ? 0 : 1); setSay(`${w}! ${w}!`); setTimeout(() => setSay(null), 2500); babySounds.call(w); }
    }, 22000);
    return () => { clearInterval(t); stopSound(); };
  }, [mood]);

  return (
    <div className="screen fade-in">
      <Header sub={`${STAGES[stage].name} · ${Math.max(1, Math.floor((now - baby.born) / 86400e3) + 1)} days old`} title={<>The <em className="serif-i">nursery</em></>} right={<div className="row" style={{ gap: 6 }}><button className="mini-pill" onClick={() => { setMuted(!muted); setMute(!muted); if (!muted) stopSound(); }} aria-label={muted ? "Unmute baby" : "Mute baby"}>{muted ? "🔇" : "🔊"}</button><button className="coins-pill" onClick={() => setShop("food")}><Coin size={22} />{total}</button></div>} />

      <div className={"nursery" + (sleeping ? " night" : "")}>
        <div className="garland">{["🎈", "⭐", "🎀", "🌙", "⭐"].map((g, i) => <span key={i}>{g}</span>)}</div>
        <div className="window" />
        {(say || (!action && mood !== "happy")) && <div className="speech" key={say || mood}>{say || lines[0]}</div>}
        <div className="baby-stage" onClick={love}><BabySVG baby={baby} mood={action === "love" || action === "eat" || action === "play" ? "happy" : mood} action={action} size={210} /></div>
        <div className="baby-name"><h2>{baby.name} {baby.gender === "girl" ? "🎀" : "💙"}</h2><p>{baby.personality} · tap {he} for a giggle</p></div>
      </div>

      <div className="card" style={{ marginTop: 14 }}>
        <div className="stat-grid">
          {Object.entries(STATS).map(([k, st]) => { const v = Math.round(statValue(baby, k, now)); return (
            <div key={k}><div className="lbl"><span>{st.icon} {st.label}</span><span className="muted">{v}%</span></div><div className="bar"><i style={{ width: v + "%", background: st.color }} /></div></div>
          ); })}
        </div>
        <div className="hr" />
        <div className="row"><span className="tiny" style={{ fontWeight: 700 }}>{STAGES[stage].name}</span><div className="stage-track grow"><div><i style={{ width: prog + "%" }} /></div></div><span className="tiny muted" style={{ fontWeight: 700 }}>{next ? next.name : "All grown 🥹"}</span></div>
      </div>

      <div className="care" style={{ marginTop: 14 }}>
        <button onClick={() => (can("feed") ? setFeedOpen(true) : blocked("feed", "feed"))}><span className="ce">🍼</span>Feed<span className={"turn" + (baby.turn?.feed === me ? " mine" : "")}>{baby.turn?.feed === me ? "your turn" : `${P[baby.turn?.feed]?.name || "anyone"}'s turn`}</span></button>
        <button onClick={bathe}><span className="ce">🛁</span>Bathe<span className={"turn" + (baby.turn?.bath === me ? " mine" : "")}>{baby.turn?.bath === me ? "your turn" : `${P[baby.turn?.bath]?.name || "anyone"}'s turn`}</span></button>
        <button onClick={play}><span className="ce">🧸</span>Play<span className="turn">anyone</span></button>
        <button onClick={sleep}><span className="ce">{sleeping ? "☀️" : "🌙"}</span>{sleeping ? "Wake" : "Sleep"}<span className="turn">{sleeping ? "zzz" : "lullaby"}</span></button>
      </div>

      <button className="card baby-home-card" onClick={() => setThings("wardrobe")}>
        <span className="bh-ic">🏠</span>
        <div className="grow"><b>{baby.name}'s things</b><div className="tiny muted">{Object.keys(baby.hats || {}).length + Object.keys(baby.onesies || {}).length} outfits · {Object.values(baby.pantry || {}).reduce((a, b) => a + b, 0)} snacks · {Object.keys(baby.extras || {}).length} toys</div></div>
        <Icon name="right" />
      </button>

      <div className="sec"><h2>Shop</h2><span className="tiny muted" style={{ fontWeight: 700 }}>Earn coins by playing, posting & answering</span></div>
      <div className="grid3">
        {[["food", "🍽️", "Food"], ["wardrobe", "👗", "Wardrobe"], ["toys", "🧸", "Toys"]].map(([k, e, n]) => (
          <button key={k} className="shop-it" onClick={() => setShop(k)}><span className="se">{e}</span><span className="sn">{n}</span></button>
        ))}
      </div>

      <div className="sec"><h2>Parenting log</h2></div>
      <div className="list">
        {(baby.log || []).slice(0, 8).map((l, i) => (
          <div key={i} className="li"><Avatar p={P[l.by]} size={28} /><span className="grow" style={{ fontSize: 14 }}><b>{l.by === me ? "You" : P[l.by]?.name}</b> {l.txt}</span><span className="val tiny">{timeAgo(l.t)}</span></div>
        ))}
        {!(baby.log || []).length && <div className="li muted">Nothing yet. Go feed your baby 🍼</div>}
      </div>

      <Sheet open={feedOpen} onClose={() => setFeedOpen(false)} title={`Feed ${baby.name}`}>
        <div className="shop-grid">
          {SHOP.food.filter((f) => !f.minStage || stage >= f.minStage).map((f) => { const c = baby.pantry?.[f.k] || 0; return (
            <button key={f.k} className="shop-it" onClick={() => feed(f)}>
              {c > 0 && <span className="cnt">×{c}</span>}
              <span className="se">{f.e}</span><span className="sn">{f.n}</span>
              <span className="sp">{c > 0 ? "Use one" : <><Coin size={14} />{f.price}</>}</span>
            </button>); })}
        </div>
        <p className="center tiny muted" style={{ marginTop: 14, fontWeight: 700 }}>After you feed, it's {partner?.name}'s turn 💞</p>
      </Sheet>
      <ThingsSheet tab={things} setTab={setThings} baby={baby} />
      <ShopSheet open={!!shop} tab={shop} setTab={setShop} onClose={() => setShop(null)} baby={baby} total={total} stage={stage} />
    </div>
  );
}

function ThingsSheet({ tab, setTab, baby }) {
  const wear = (patch) => store.put("baby", "main", patch, { merge: true });
  const hats = SHOP.hats.filter((h) => baby.hats?.[h.k]);
  const onesies = SHOP.onesies.filter((o) => o.price === 0 || baby.onesies?.[o.k]);
  const food = SHOP.food.filter((f) => (baby.pantry?.[f.k] || 0) > 0);
  const toys = SHOP.extras.filter((x) => baby.extras?.[x.k]);
  return (
    <Sheet open={!!tab} onClose={() => setTab(null)} full title={`${baby.name}'s things`}>
      <Segmented value={tab || "wardrobe"} onChange={setTab} options={[{ v: "wardrobe", l: "Wardrobe" }, { v: "food", l: "Food" }, { v: "toys", l: "Toys" }]} />
      <div className="center" style={{ margin: "10px 0" }}><BabySVG baby={baby} mood="happy" size={120} /></div>
      {tab === "wardrobe" && (<>
        <div className="eyebrow" style={{ margin: "4px 0 8px" }}>Hats & bows · tap to wear</div>
        {hats.length ? <div className="shop-grid">{hats.map((h) => <button key={h.k} className={"shop-it owned" + (baby.hat === h.k ? " on" : "")} onClick={() => wear({ hat: baby.hat === h.k ? null : h.k })}><span className="se">{h.e}</span><span className="sn">{h.n}</span><span className="sp">{baby.hat === h.k ? "Wearing" : "Wear"}</span></button>)}</div> : <p className="tiny muted">No hats yet. Get some in the shop 🛍️</p>}
        <div className="eyebrow" style={{ margin: "16px 0 8px" }}>Onesies</div>
        <div className="shop-grid">{onesies.map((o) => <button key={o.k} className={"shop-it owned" + (baby.onesie === o.c ? " on" : "")} onClick={() => wear({ onesie: o.c })}><span className="se"><span style={{ width: 34, height: 34, borderRadius: 10, background: o.c, display: "block" }} /></span><span className="sn">Onesie</span><span className="sp">{baby.onesie === o.c ? "Wearing" : "Wear"}</span></button>)}</div>
      </>)}
      {tab === "food" && (food.length ? <div className="shop-grid">{food.map((f) => <div key={f.k} className="shop-it owned"><span className="cnt">×{baby.pantry[f.k]}</span><span className="se">{f.e}</span><span className="sn">{f.n}</span><span className="sp">In the pantry</span></div>)}</div> : <Empty emoji="🍼" title="The pantry is empty" text="Buy food in the shop so it's ready when she's hungry." />)}
      {tab === "toys" && (toys.length ? <div className="shop-grid">{toys.map((x) => <button key={x.k} className={"shop-it owned" + (baby.equip?.[x.k] ? " on" : "")} onClick={() => wear({ equip: { [x.k]: !baby.equip?.[x.k] } })}><span className="se">{x.e}</span><span className="sn">{x.n}</span><span className="sp">{baby.equip?.[x.k] ? "Playing with it" : "Give it to her"}</span></button>)}</div> : <Empty emoji="🧸" title="No toys yet" text="Toys make her happier. Find them in the shop." />)}
    </Sheet>
  );
}

function ShopSheet({ open, tab, setTab, onClose, baby, total, stage }) {
  const buyFood = async (f) => {
    if (total < f.price) return toast("Not enough coins yet 🪙");
    await spend(f.price, f.n);
    await store.put("baby", "main", { pantry: { [f.k]: (baby.pantry?.[f.k] || 0) + 1 } }, { merge: true });
    toast(`${f.n} added to the pantry`, f.e);
  };
  const buyOrEquip = async (kind, it) => {
    const ownedKey = kind === "hats" ? "hats" : kind === "onesies" ? "onesies" : "extras";
    const owned = it.price === 0 || baby[ownedKey]?.[it.k];
    if (!owned) {
      if (it.minStage && stage < it.minStage) return toast(`Unlocks when ${baby.name} is older`, "🔒");
      if (total < it.price) return toast("Not enough coins yet 🪙");
      await spend(it.price, it.n);
      await store.put("baby", "main", { [ownedKey]: { [it.k]: true }, ...(it.fun ? { stats: { fun: { v: 100, t: Date.now() } } } : {}) }, { merge: true, notify: N(`🛍️ New ${it.n.toLowerCase()} for ${baby.name}!`, `${myNameForPartner()} went shopping ${it.e || "👕"}`, "/#baby") });
      burst("hearts");
    }
    if (kind === "hats") await store.put("baby", "main", { hat: baby.hat === it.k ? null : it.k }, { merge: true });
    else if (kind === "onesies") await store.put("baby", "main", { onesie: it.c }, { merge: true });
    else await store.put("baby", "main", { equip: { [it.k]: !baby.equip?.[it.k] } }, { merge: true });
  };
  return (
    <Sheet open={open} onClose={onClose} title="Baby shop" full>
      <div className="row" style={{ marginBottom: 14 }}>
        <div className="grow"><Segmented value={tab} onChange={setTab} options={[{ v: "food", l: "Food" }, { v: "wardrobe", l: "Wardrobe" }, { v: "toys", l: "Toys" }]} /></div>
        <span className="coins-pill"><Coin size={20} />{total}</span>
      </div>
      <div className="center" style={{ marginBottom: 10 }}><BabySVG baby={baby} mood="happy" size={130} /></div>
      {tab === "food" && <div className="shop-grid">{SHOP.food.map((f) => (
        <button key={f.k} className="shop-it" onClick={() => buyFood(f)}>{(baby.pantry?.[f.k] || 0) > 0 && <span className="cnt">×{baby.pantry[f.k]}</span>}<span className="se">{f.e}</span><span className="sn">{f.n}</span><span className="sp"><Coin size={14} />{f.price}</span></button>
      ))}</div>}
      {tab === "wardrobe" && (<>
        <div className="eyebrow" style={{ margin: "6px 0 10px" }}>Hats & bows</div>
        <div className="shop-grid">{SHOP.hats.map((h) => { const own = baby.hats?.[h.k]; return (
          <button key={h.k} className={"shop-it" + (own ? " owned" : "") + (baby.hat === h.k ? " on" : "")} onClick={() => buyOrEquip("hats", h)}><span className="se">{h.e}</span><span className="sn">{h.n}</span><span className="sp">{own ? (baby.hat === h.k ? "Wearing" : "Wear") : <><Coin size={14} />{h.price}</>}</span></button>); })}</div>
        <div className="eyebrow" style={{ margin: "18px 0 10px" }}>Onesies</div>
        <div className="shop-grid">{SHOP.onesies.map((o) => { const own = o.price === 0 || baby.onesies?.[o.k]; return (
          <button key={o.k} className={"shop-it" + (own ? " owned" : "") + (baby.onesie === o.c ? " on" : "")} onClick={() => buyOrEquip("onesies", o)}><span className="se"><span style={{ width: 36, height: 36, borderRadius: 12, background: o.c, display: "block", boxShadow: "inset 0 -4px 0 rgba(0,0,0,.08)" }} /></span><span className="sn">{o.n}</span><span className="sp">{own ? (baby.onesie === o.c ? "Wearing" : "Wear") : <><Coin size={14} />{o.price}</>}</span></button>); })}</div>
      </>)}
      {tab === "toys" && <div className="shop-grid">{SHOP.extras.map((x) => { const own = baby.extras?.[x.k]; return (
        <button key={x.k} className={"shop-it" + (own ? " owned" : "") + (baby.equip?.[x.k] ? " on" : "")} onClick={() => buyOrEquip("extras", x)}><span className="se">{x.e}</span><span className="sn">{x.n}</span><span className="sp">{own ? (baby.equip?.[x.k] ? "Using" : "Use") : x.minStage && stage < x.minStage ? "🔒 Older" : <><Coin size={14} />{x.price}</>}</span></button>); })}</div>}
    </Sheet>
  );
}

/* ---------------- Have a baby: quiz → design → reveal ---------------- */
const QUIZ = [
  { q: "Who's going to be the stricter parent?", a: [["🙋", "Me, obviously"], ["👉", "Them, 100%"], ["🤝", "We're both softies"], ["😂", "The baby will run the house"]] },
  { q: "Baby's first word will be…", a: [["👩", "Mama"], ["👨", "Dada"], ["🍕", "Food"], ["📱", "\"Phone\""]] },
  { q: "Baby will definitely get…", a: [["😂", "My laugh"], ["👀", "Their eyes"], ["😤", "Our stubbornness"], ["💃", "Our dance moves"]] },
  { q: "Pick your baby's vibe", a: [["☀️", "Little sunshine"], ["😴", "Sleepyhead"], ["😈", "Tiny chaos gremlin"], ["🤓", "Baby genius"]], key: "personality" },
];
const NAMES = { girl: ["Amara", "Zuri", "Ada", "Nia", "Luna", "Ivy", "Adaeze", "Mila"], boy: ["Kai", "Tobi", "Eli", "Zion", "Leo", "Jayden", "Obi", "Nate"] };

function BabyQuiz() {
  const { me, partnerId, my, partner } = useMe();
  const [step, setStep] = useState(-1);
  const [ans, setAns] = useState({});
  const [look, setLook] = useState({ skin: SKINS[2], hair: HAIRS[0], hairStyle: "curls" });
  const [gender, setGender] = useState(null);
  const [name, setName] = useState("");
  const [revealed, setRevealed] = useState(false);
  const finalGender = useMemo(() => gender === "surprise" ? (Math.random() < 0.5 ? "girl" : "boy") : gender, [gender]);

  const create = async () => {
    const t = Date.now();
    const stats = Object.fromEntries(Object.keys(STATS).map((k) => [k, { v: 80, t }]));
    await store.put("baby", "main", {
      name: name.trim(), gender: finalGender, ...look, onesie: finalGender === "girl" ? ONESIES[0] : ONESIES[1],
      personality: QUIZ[3].a[ans[3] ?? 0][1], quiz: ans, born: t, xp: 0, stats, pantry: { milk: 3, banana: 2 },
      hats: {}, extras: {}, onesies: { onesie0: true, onesie1: true }, equip: {}, hat: null,
      turn: { feed: partnerId, bath: me }, turnAt: { feed: t, bath: t }, log: [{ t, by: me, txt: `welcomed ${name.trim()} into the world 👶` }],
    }, { notify: N(`👶 You're a parent!`, `${myNameForPartner()} just had your baby. Meet ${name.trim()} ${finalGender === "girl" ? "🎀" : "💙"}`, "/#baby") });
    earn("babyshower", 100, "Baby shower gift 🎁");
    try { localStorage.setItem("lb_stage", 0); } catch {}
  };

  if (step === -1) return (
    <div className="screen fade-in">
      <Header sub="A little one for the two of you" title={<>Let's have a <em className="serif-i">baby</em></>} />
      <div className="nursery" style={{ minHeight: 300, display: "grid", placeItems: "center" }}>
        <div className="garland">{["🎈", "⭐", "🎀", "🌙", "⭐"].map((g, i) => <span key={i}>{g}</span>)}</div>
        <div className="window" />
        <div className="reveal" style={{ paddingTop: 30 }}><span className="gift">🍼</span></div>
      </div>
      <div className="card" style={{ marginTop: 14 }}>
        <p style={{ fontWeight: 700, lineHeight: 1.5 }}>Raise a baby together, {my.name} & {partner?.name}. Take turns feeding and bathing, play with them, dress them up, and watch them grow from newborn to little one. 🥹</p>
        <p className="tiny muted" style={{ marginTop: 8, fontWeight: 700 }}>Everything you do in the app earns coins for the baby fund.</p>
      </div>
      <button className="btn" style={{ marginTop: 16 }} onClick={() => setStep(0)}>Let's do this 💕</button>
    </div>
  );

  if (step < QUIZ.length) {
    const q = QUIZ[step];
    return (
      <div className="screen fade-in" key={step}>
        <div className="ob-progress">{[...QUIZ, 1, 2, 3].map((_, i) => <i key={i} className={i <= step ? "on" : ""} />)}</div>
        <div className="ob-step" style={{ fontSize: 13, fontWeight: 700, color: "var(--ink3)", textTransform: "uppercase", letterSpacing: ".08em" }}>Baby quiz · {step + 1}/{QUIZ.length}</div>
        <h2 className="g-q" style={{ fontSize: 30, marginTop: 10 }}>{q.q}</h2>
        <div className="col">{q.a.map(([e, t], i) => <button key={i} className="opt" onClick={() => { setAns({ ...ans, [step]: i }); setStep(step + 1); }}><span className="k" style={{ fontSize: 18 }}>{e}</span>{t}</button>)}</div>
      </div>
    );
  }
  if (step === QUIZ.length) return (
    <div className="screen fade-in">
      <div className="ob-progress">{[...QUIZ, 1, 2, 3].map((_, i) => <i key={i} className={i <= step ? "on" : ""} />)}</div>
      <h2 className="g-q" style={{ fontSize: 30 }}>What will they look like?</h2>
      <div className="center"><BabySVG baby={{ ...look, stage: 1, gender: "boy", onesie: ONESIES[6] }} mood="happy" size={170} /></div>
      <span className="label">Skin</span>
      <div className="swatches">{SKINS.map((c) => <button key={c} className={"swatch" + (look.skin === c ? " on" : "")} style={{ background: c }} onClick={() => setLook({ ...look, skin: c })} />)}</div>
      <span className="label">Hair colour</span>
      <div className="swatches">{HAIRS.map((c) => <button key={c} className={"swatch" + (look.hair === c ? " on" : "")} style={{ background: c }} onClick={() => setLook({ ...look, hair: c })} />)}</div>
      <span className="label">Hair</span>
      <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>{HAIR_STYLES.map((h) => <button key={h.k} className={"chip" + (look.hairStyle === h.k ? " acc" : "")} onClick={() => setLook({ ...look, hairStyle: h.k })}>{h.l}</button>)}</div>
      <button className="btn" style={{ marginTop: 22 }} onClick={() => setStep(step + 1)}>Looks perfect</button>
    </div>
  );
  if (step === QUIZ.length + 1) return (
    <div className="screen fade-in">
      <div className="ob-progress">{[...QUIZ, 1, 2, 3].map((_, i) => <i key={i} className={i <= step ? "on" : ""} />)}</div>
      <h2 className="g-q" style={{ fontSize: 30 }}>Boy, girl, or surprise us?</h2>
      <div className="col">
        {[["girl", "🎀", "A baby girl"], ["boy", "💙", "A baby boy"], ["surprise", "🎁", "Surprise us!"]].map(([k, e, t]) => <button key={k} className={"opt" + (gender === k ? " sel" : "")} onClick={() => setGender(k)}><span className="k" style={{ fontSize: 18 }}>{e}</span>{t}</button>)}
      </div>
      <button className="btn" style={{ marginTop: 20 }} disabled={!gender} onClick={() => setStep(step + 1)}>Continue</button>
    </div>
  );
  if (!revealed) return (
    <div className="screen fade-in">
      <div className="ob-progress">{[...QUIZ, 1, 2, 3].map((_, i) => <i key={i} className="on" />)}</div>
      <h2 className="g-q" style={{ fontSize: 30 }}>Tap the gift for the big reveal…</h2>
      <button className="reveal" style={{ width: "100%", padding: "40px 0" }} onClick={() => { setRevealed(true); burst("confetti"); setName(""); }}><span className="gift">🎁</span></button>
    </div>
  );
  return (
    <div className="screen fade-in">
      <div className="center" style={{ paddingTop: 10 }}>
        <div className="eyebrow" style={{ justifyContent: "center" }}>Congratulations!</div>
        <h2 className="display" style={{ fontSize: 30, fontWeight: 700, margin: "6px 0" }}>It's a {finalGender}! {finalGender === "girl" ? "🎀" : "💙"}</h2>
        <BabySVG baby={{ ...look, stage: 0, gender: finalGender, onesie: finalGender === "girl" ? ONESIES[0] : ONESIES[1] }} mood="happy" size={200} />
      </div>
      <span className="label">What's their name?</span>
      <input className="field" style={{ fontSize: 22, fontWeight: 700 }} value={name} onChange={(e) => setName(e.target.value)} placeholder="Name your baby" maxLength={18} />
      <div className="row" style={{ flexWrap: "wrap", gap: 8, marginTop: 12 }}>{NAMES[finalGender].map((n) => <button key={n} className="chip" onClick={() => setName(n)}>{n}</button>)}</div>
      <button className="btn" style={{ marginTop: 20 }} disabled={!name.trim()} onClick={create}>Welcome home, {name || "baby"} 🏡</button>
    </div>
  );
}
