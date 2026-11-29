import React, { useEffect, useRef, useState } from "react";
import { store, useMe, useList, useCol, timeAgo } from "../lib/store";
import { Icon, Avatar, Header, Sheet, burst, Coin, toast, ConfirmButton } from "../ui";
import { GAME_DEFS, DEFS } from "../games/games";
import { inviteGame, acceptGame, realert, move, awardGame, inGame, DEFS_REF, other, endGame } from "../games/engine";
import { SECRET_MATCH, WOULD_YOU_RATHER, THIS_OR_THAT, MOST_LIKELY } from "../data/content";
import { N, myNameForPartner } from "../lib/love";
import Replay from "../games/Replay";

DEFS_REF.current = DEFS;

export default function Play({ overlay, clearOverlay }) {
  const { me, partnerId, my, partner } = useMe();
  const games = useList("games");
  const [open, setOpen] = useState(() => location.hash.split("/")[1] || null);
  const [level, setLevel] = useState(null);
  useEffect(() => { if (overlay?.game) { setOpen(overlay.game); clearOverlay(); } }, [overlay]);
  useEffect(() => { const h = () => { const id = location.hash.split("/")[1]; if (id) setOpen(id); }; window.addEventListener("hashchange", h); return () => window.removeEventListener("hashchange", h); }, []);

  const live = games.filter((g) => g.status === "active" || g.status === "invite").sort((a, b) => b.updatedAt - a.updatedAt);
  const done = games.filter((g) => g.status === "done").sort((a, b) => (b.endedAt || 0) - (a.endedAt || 0));
  const history = games.filter((g) => g.status === "done" || (g.status === "ended" && g.startedAt)).sort((a, b) => (b.endedAt || 0) - (a.endedAt || 0));
  const P = { [me]: my, [partnerId]: partner };
  // The stacked, all-time scoreboard
  const tally = { wins: { [me]: 0, [partnerId]: 0 }, pts: { [me]: 0, [partnerId]: 0 }, ties: 0, played: done.length };
  done.forEach((g) => {
    if (DEFS[g.type]?.coop) return;
    if (g.winner === "tie") tally.ties++; else if (tally.wins[g.winner] !== undefined) tally.wins[g.winner]++;
    tally.pts[me] += g.scores?.[me] || 0; tally.pts[partnerId] += g.scores?.[partnerId] || 0;
  });
  const leader = tally.wins[me] === tally.wins[partnerId] ? null : tally.wins[me] > tally.wins[partnerId] ? me : partnerId;

  const begin = async (def, opts) => {
    const existing = live.find((g) => g.type === def.k);
    if (existing) return setOpen(existing.id);
    if (def.needsLevel && !opts) return setLevel(def);
    const id = await inviteGame(def, me, partnerId, opts || {});
    toast(`${partner?.name} has been alerted 🔔`);
    setOpen(id);
  };

  return (
    <div className="screen fade-in">
      <Header sub="Live, turn by turn" title={<>Let's <em>play</em></>} />

      <div className="game-hero" style={{ background: "linear-gradient(150deg, #1E1A22, #3A2232 60%, color-mix(in srgb, var(--accent) 70%, #1E1A22))", minHeight: 0 }}>
        <div className="eyebrow">All-time scoreboard · {tally.played} game{tally.played === 1 ? "" : "s"}</div>
        <div className="total-score">
          <div><Avatar p={my} size={44} /><b>{tally.wins[me]}</b><span>You {leader === me && "👑"}</span></div>
          <i>wins</i>
          <div><Avatar p={partner} size={44} /><b>{tally.wins[partnerId]}</b><span>{partner?.name} {leader === partnerId && "👑"}</span></div>
        </div>
        <p style={{ maxWidth: "none", fontSize: 13 }}>{leader ? `${leader === me ? "You're" : `${partner?.name} is`} the reigning ${P[leader]?.crown || "champ"} 👑` : "Dead even. Time to break the tie."} · Points: {tally.pts[me]}–{tally.pts[partnerId]}{tally.ties ? ` · ${tally.ties} tie${tally.ties > 1 ? "s" : ""}` : ""}</p>
      </div>

      {live.length > 0 && (<>
        <div className="sec"><h2>Live now</h2></div>
        <div className="col">
          {live.map((g) => {
            const def = DEFS[g.type]; if (!def) return null;
            const invite = g.status === "invite";
            const mine = invite ? g.invitedBy !== me : g.turn === me;
            return (
              <div key={g.id} role="button" tabIndex={0} className={"card live-row" + (mine ? " your-turn" : "")} style={{ textAlign: "left", cursor: "pointer" }} onClick={() => setOpen(g.id)}>
                <div className="live-ic" style={{ background: def.bg }}>{def.e}</div>
                <div className="grow"><b>{def.n}</b><div className="tiny muted" style={{ fontWeight: 600 }}>{invite ? (g.invitedBy === me ? `Waiting for ${partner?.name} to join…` : `🟢 ${partner?.name} invited you. Tap to join`) : mine ? "🟢 Your turn!" : `${partner?.name}'s turn…`} {!invite && `· ${g.scores[me]}–${g.scores[partnerId]}`}</div></div>
                <ConfirmButton label="End" confirm="End it?" onConfirm={() => { endGame(g); toast("Game ended"); }} />
              </div>
            );
          })}
        </div>
      </>)}

      <div className="sec"><h2>Pick a game</h2><span className="pill gold"><Coin size={13} /> win 30 · play 15</span></div>
      <div className="games-grid">
        {GAME_DEFS.map((g) => (
          <button key={g.k} className="game-tile" style={{ background: g.bg, color: g.dark ? "#fff" : undefined }} onClick={() => begin(g)}>
            {g.tag && <span className="tag" style={g.dark ? { background: "rgba(255,255,255,.18)" } : {}}>{g.tag}</span>}
            <span className="ge">{g.e}</span>
            <div><h4>{g.n}</h4><p>{g.d}</p></div>
          </button>
        ))}
      </div>

      {history.length > 0 && (<>
        <div className="sec"><h2>Results history</h2><span className="tiny muted" style={{ fontWeight: 600 }}>Tap a game to see every answer</span></div>
        <div className="list">
          {history.slice(0, 30).map((g) => (
            <button key={g.id} className="li" onClick={() => setOpen(g.id)}>
              <span style={{ fontSize: 22 }}>{DEFS[g.type]?.e}</span>
              <span className="grow">{DEFS[g.type]?.n}<div className="tiny muted">{timeAgo(g.endedAt)} ago</div></span>
              <span className="val">{g.status === "ended" ? "🛑 Ended early" : DEFS[g.type]?.coop ? `💞 ${g.scores[me]} matched` : g.winner === "tie" ? "🤝 Tie" : g.winner === me ? "👑 You" : `👑 ${partner?.name}`} · {g.scores[me]}–{g.scores[partnerId]}</span>
            </button>
          ))}
        </div>
      </>)}

      <Sheet open={!!level} onClose={() => setLevel(null)} title="Choose your spice">
        <div className="col">
          {[["🍬", "Sweet", "Cute and silly"], ["💭", "Deep", "Get to know each other"], ["😏", "Flirty", "Things heat up"], ["🌶️", "Spicy", "After dark only"]].map(([e, n, d], i) => (
            <button key={n} className="env-card" onClick={() => { const def = level; setLevel(null); begin(def, { level: i }); }}>
              <div className="env-ic">{e}</div>
              <div className="grow"><b>{n}</b><div className="tiny muted">{d}</div></div>
              <Icon name="right" />
            </button>
          ))}
        </div>
      </Sheet>

      <GameSheet id={open} onClose={() => { setOpen(null); if (location.hash.includes("/")) history.replaceState(null, "", "#play"); }} onRematch={(def, opts) => { setOpen(null); setTimeout(() => begin(def, opts), 350); }} />
    </div>
  );
}

/* ---------- One game: lobby → live play → results ---------- */
function GameSheet({ id, onClose, onRematch }) {
  const games = useCol("games");
  const presenceCol = useCol("presence");
  const { me, partnerId, my, partner } = useMe();
  const s = id ? games[id] : null;
  const def = s && DEFS[s.type];
  const hiddenAt = useRef(0);
  const [, tick] = useState(0);
  const P = { [me]: my, [partnerId]: partner };
  const mv = (fn) => move(s, fn, DEFS);

  // Live presence heartbeat while this game is open
  useEffect(() => {
    if (!id) return;
    store.openGame = id;
    const beat = () => document.visibilityState === "visible" && store.put("presence", me, { game: id, t: Date.now() });
    beat();
    const iv = setInterval(beat, 8000);
    const t2 = setInterval(() => tick((x) => x + 1), 4000);
    return () => { clearInterval(iv); clearInterval(t2); store.openGame = null; store.put("presence", me, { game: null, t: Date.now() }); };
  }, [id]);

  // Anti-cheat: leaving the app during your turn changes your question
  useEffect(() => {
    if (!s || s.status !== "active") return;
    const onVis = async () => {
      if (document.visibilityState === "hidden") { hiddenAt.current = Date.now(); store.put("presence", me, { game: null, t: Date.now() }); return; }
      const away = Date.now() - hiddenAt.current;
      store.put("presence", me, { game: id, t: Date.now() });
      const cur = store.docs.games?.[id];
      if (!hiddenAt.current || away < 2500 || !cur || cur.status !== "active" || cur.turn !== me || !DEFS[cur.type]?.leave) return;
      hiddenAt.current = 0;
      let changed = false;
      await move(cur, (n) => { changed = DEFS[cur.type].leave(n, me); if (changed) n.data.note = { by: me, at: Date.now(), text: `${myNameForPartner()} left the app during their turn, so they got a new question.` }; }, DEFS);
      if (changed) { toast("You left during your turn, so you got a new question 🚫"); store.notify({ ...N(`🚫 ${myNameForPartner()} left the game for ${Math.round(away / 1000)}s`, "Their question was swapped so nobody can cheat 😏", `/#play/${id}`), feed: false }); }
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [s?.status, s?.id]);

  useEffect(() => { if (s?.status === "done") { awardGame(s, me); if (s.winner === me) burst("confetti"); } }, [s?.status]);

  const theirP = presenceCol[partnerId];
  const partnerHere = !!theirP && theirP.game === id && Date.now() - (theirP.t || 0) < 25000;
  const Comp = def?.comp;
  return (
    <Sheet open={!!s} onClose={onClose} full title={def ? `${def.e} ${def.n}` : ""}>
      {s && (<>
        <div className="live-strip">
          <span className="live-p on"><i /> You</span>
          <span className={"live-p" + (partnerHere ? " on" : "")}><i /> {partner?.name} {partnerHere ? "is here" : "is away"}</span>
          {(s.status === "active" || s.status === "invite") && <ConfirmButton label="End game" confirm="Tap again to end" style={{ marginLeft: "auto" }} onConfirm={() => { endGame(s); toast("Game ended"); onClose(); }} />}
        </div>
        {s.status === "invite" ? <Lobby s={s} def={def} me={me} P={P} partnerHere={partnerHere} />
          : (<>
            {!def.coop && (
              <div className="scoreboard" style={{ marginBottom: 16 }}>
                <div className="sb-side"><Avatar p={my} size={40} /><div><div className="sb-score">{s.scores[me]}</div><div className="sb-name">You {s.turn === me && <span className="turn-dot" />}</div></div></div>
                <div className="sb-mid">{s.status === "done" ? "FINAL" : s.turn === me ? "YOUR TURN" : "THEIR TURN"}</div>
                <div className="sb-side r"><Avatar p={partner} size={40} /><div><div className="sb-score">{s.scores[partnerId]}</div><div className="sb-name">{s.turn === partnerId && <span className="turn-dot" />} {partner?.name}</div></div></div>
              </div>
            )}
            {s.status === "active" && !partnerHere && <div className="banner" style={{ marginBottom: 12 }}>⏸️ {partner?.name} isn't in the game right now. <button className="btn xs ghost" style={{ marginLeft: "auto" }} onClick={() => { realert(s, def); toast("Alert sent 🔔"); }}>Alert</button></div>}
            {s.status === "ended" ? (<div><div className="banner" style={{ marginBottom: 8 }}>🛑 This game was ended early{s.endedBy ? ` by ${s.endedBy === me ? "you" : partner?.name}` : ""}.</div><Replay s={s} me={me} them={partnerId} P={P} /></div>) : s.status === "done" ? <Results s={s} def={def} P={P} me={me} them={partnerId} onRematch={() => onRematch(def, s.data?.level !== undefined ? { level: s.data.level } : undefined)} /> : <Comp s={s} me={me} them={partnerId} P={P} mv={mv} />}
          </>)}
      </>)}
    </Sheet>
  );
}

function Lobby({ s, def, me, P, partnerHere }) {
  const them = other(s, me);
  const iInvited = s.invitedBy === me;
  return (
    <div className="lobby">
      <div className="lobby-art" style={{ background: def.bg }}>{def.e}</div>
      <h2 className="display" style={{ fontSize: 24, textAlign: "center", marginTop: 14 }}>{def.n}</h2>
      <p className="center muted" style={{ fontWeight: 500, margin: "6px 0 18px" }}>{def.d}</p>
      <div className="lobby-players">
        <div className="on"><Avatar p={P[me]} size={56} online /><b>You</b><span>Ready</span></div>
        <span className="vs">VS</span>
        <div className={partnerHere ? "on" : ""}><Avatar p={P[them]} size={56} online={partnerHere} /><b>{P[them]?.name}</b><span>{partnerHere ? "Here!" : iInvited ? "Not here yet" : "Invited you"}</span></div>
      </div>
      {iInvited ? (<>
        <p className="center tiny muted" style={{ fontWeight: 600, margin: "18px 0 10px" }}>{partnerHere ? `${P[them]?.name} is here. They just need to tap "Let's start".` : `We alerted ${P[them]?.name}. The game starts when they join.`}</p>
        <button className="btn ghost" onClick={() => { realert(s, def); toast(`${P[them]?.name} alerted again 🔔`); }}>🔔 Alert {P[them]?.name} again</button>
        <button className="btn plain" style={{ marginTop: 10 }} onClick={() => store.put("games", s.id, { status: "cancelled" }, { merge: true })}>Cancel game</button>
      </>) : (<>
        <button className="btn" style={{ marginTop: 20 }} onClick={() => acceptGame(s)}>Let's start! 🎮</button>
        <button className="btn plain" style={{ marginTop: 10 }} onClick={() => store.put("games", s.id, { status: "cancelled" }, { merge: true, notify: N(`😢 ${myNameForPartner()} can't play right now`, `Maybe later for ${def.n}`, "/#play") })}>Not now</button>
      </>)}
      <div className="card" style={{ marginTop: 18 }}><div className="eyebrow">How it works</div><p className="tiny" style={{ marginTop: 6, lineHeight: 1.6, color: "var(--ink2)" }}>You take turns, live. When it's your turn the other person watches it happen. Leaving the app during your turn swaps your question, so no googling 😏</p></div>
    </div>
  );
}

function Results({ s, def, P, me, them, onRematch }) {
  const w = s.winner;
  if (def.coop) {
    const total = s.data.qs.length;
    const m = s.scores[me];
    if (s.type === "match") {
      const items = s.data.qs.map((i) => SECRET_MATCH[i]).filter((_, i) => s.data.votes[i]?.[me] && s.data.votes[i]?.[them]);
      return (<div className="crown-screen">
        <div className="big">🤫</div>
        <h2>{items.length} secret match{items.length === 1 ? "" : "es"}</h2>
        <p className="muted" style={{ fontWeight: 500, margin: "6px 0 18px" }}>You both said yes to…</p>
        <div className="col" style={{ textAlign: "left" }}>{items.length ? items.map((t) => <div key={t} className="card" style={{ padding: 14, fontWeight: 600 }}>😍 {t}</div>) : <p className="muted">No overlap this time. Try another round 😂</p>}</div>
        <button className="btn" style={{ marginTop: 20 }} onClick={onRematch}>New deck</button>
      </div>);
    }
    const pct = Math.round((m / total) * 100);
    const label = (h, v) => { if (v === -1) return "⏱️"; if (s.type === "likely") { const u = [h.first, h.first === me ? them : me][v]; return u === me ? "You" : P[them]?.name; } const list = s.type === "wyr" ? WOULD_YOU_RATHER : THIS_OR_THAT; return list[h.i][v]; };
    const qText = (h) => (s.type === "likely" ? MOST_LIKELY[h.i] : (s.type === "wyr" ? WOULD_YOU_RATHER : THIS_OR_THAT)[h.i].join(" vs "));
    return (<div className="crown-screen">
      <div className="big">{pct >= 75 ? "💞" : pct >= 50 ? "💗" : "😂"}</div>
      <h2>{pct}% in sync</h2>
      <p className="muted" style={{ fontWeight: 500, margin: "6px 0 18px" }}>{pct >= 75 ? "Basically the same person." : pct >= 50 ? "Opposites attract, kind of." : "Chaos couple energy."}</p>
      <div className="col" style={{ textAlign: "left" }}>
        {(s.data.hist || []).map((h, i) => (
          <div key={i} className="card" style={{ padding: 12 }}>
            <div className="tiny muted" style={{ fontWeight: 600 }}>{qText(h)}</div>
            <div className="row" style={{ marginTop: 6, fontWeight: 600, fontSize: 14 }}><span className="grow">You: {label(h, h[me])}</span><span className="grow">{P[them]?.name}: {label(h, h[them])}</span>{h[me] === h[them] && h[me] !== -1 && "💞"}</div>
          </div>
        ))}
      </div>
      <button className="btn" style={{ marginTop: 20 }} onClick={onRematch}>Play again</button>
    </div>);
  }
  return (
    <div className="crown-screen">
      <div className="big">{w === "tie" ? "🤝" : "👑"}</div>
      <h2>{w === "tie" ? "It's a tie!" : w === me ? `Long live ${P[me]?.crown || "the champ"} You!` : `Long live ${P[w]?.crown || "Champ"} ${P[w]?.name}`}</h2>
      <p className="muted" style={{ fontWeight: 500, margin: "8px 0 4px" }}>{w === me ? "Bow down. You earned it." : w === "tie" ? "Too evenly matched. Rematch to settle it." : `${P[w]?.name} takes the crown this time.`}</p>
      <p className="row" style={{ justifyContent: "center", fontWeight: 600, marginTop: 8 }}><Coin /> +{w === me ? 30 : w === "tie" ? 20 : 15} coins for the baby fund</p>
      <p className="tiny muted" style={{ marginTop: 6, fontWeight: 600 }}>Added to your all-time scoreboard ✓</p>
      <button className="btn" style={{ marginTop: 22 }} onClick={onRematch}>{w === me ? "Defend the crown" : "Rematch 😤"}</button>
      <div style={{ textAlign: "left" }}><Replay s={s} me={me} them={them} P={P} /></div>
    </div>
  );
}
