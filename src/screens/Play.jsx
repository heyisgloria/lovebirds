import React, { useEffect, useMemo, useState } from "react";
import { store, useMe, useList, useCol, timeAgo } from "../lib/store";
import { Icon, Avatar, Header, Sheet, burst, Coin, Segmented } from "../ui";
import { GAME_DEFS, DEFS } from "../games/games";
import { startGame, move, awardGame, other } from "../games/engine";
import { SECRET_MATCH, WOULD_YOU_RATHER, THIS_OR_THAT } from "../data/content";

export default function Play() {
  const { me, partnerId, my, partner } = useMe();
  const games = useList("games");
  const [open, setOpen] = useState(null);
  const [level, setLevel] = useState(null);
  const active = games.filter((g) => g.status === "active").sort((a, b) => (b.turn === me) - (a.turn === me) || b.updatedAt - a.updatedAt);
  const done = games.filter((g) => g.status === "done").sort((a, b) => b.endedAt - a.endedAt);
  const P = { [me]: my, [partnerId]: partner };
  const wins = { [me]: 0, [partnerId]: 0 };
  done.forEach((g) => { if (wins[g.winner] !== undefined && !DEFS[g.type]?.coop) wins[g.winner]++; });
  const reigning = done.find((g) => g.winner && g.winner !== "tie" && !DEFS[g.type]?.coop);

  const begin = async (def, opts) => {
    const existing = active.find((g) => g.type === def.k);
    if (existing) return setOpen(existing.id);
    if (def.needsLevel && !opts) return setLevel(def);
    const id = await startGame(def, me, partnerId, opts || {});
    setOpen(id);
  };

  return (
    <div className="screen fade-in">
      <Header sub="Game night, every night" title={<>Let's <em className="serif-i">play</em></>} />

      <div className="game-hero" style={{ background: "linear-gradient(150deg, #2B1E1A, #4A2A2E 60%, color-mix(in srgb, var(--accent) 70%, #2B1E1A))" }}>
        <span className="art">👑</span>
        <div className="eyebrow">Hall of fame</div>
        <h2>{reigning ? `${P[reigning.winner]?.crown || "Champ"} ${P[reigning.winner]?.name}` : "No royalty yet"}</h2>
        <p>{reigning ? `won ${DEFS[reigning.type]?.n} ${timeAgo(reigning.endedAt)} ago` : "Win a game to claim the crown."}</p>
        <div className="row" style={{ marginTop: 16, gap: 10 }}>
          <div className="row" style={{ background: "rgba(255,255,255,.12)", padding: "8px 12px", borderRadius: 16, gap: 8 }}><Avatar p={my} size={28} /><b style={{ fontSize: 20 }}>{wins[me]}</b></div>
          <span style={{ opacity: .6, fontWeight: 700 }}>vs</span>
          <div className="row" style={{ background: "rgba(255,255,255,.12)", padding: "8px 12px", borderRadius: 16, gap: 8 }}><Avatar p={partner} size={28} /><b style={{ fontSize: 20 }}>{wins[partnerId]}</b></div>
        </div>
      </div>

      {active.length > 0 && (<>
        <div className="sec"><h2>In progress</h2></div>
        <div className="col">
          {active.map((g) => {
            const def = DEFS[g.type]; const mine = g.turn === me;
            return (
              <button key={g.id} className={"card live-row" + (mine ? " your-turn" : "")} style={{ textAlign: "left" }} onClick={() => setOpen(g.id)}>
                <div className="live-ic" style={{ background: def.bg }}>{def.e}</div>
                <div className="grow"><b>{def.n}</b><div className="tiny muted" style={{ fontWeight: 700 }}>{mine ? "🟢 Your turn!" : `Waiting for ${partner?.name}…`} · {g.scores[me]}–{g.scores[partnerId]}</div></div>
                <Icon name="right" />
              </button>
            );
          })}
        </div>
      </>)}

      <div className="sec"><h2>All games</h2><span className="pill gold"><Coin size={13} /> win 30 · play 15</span></div>
      <div className="games-grid">
        {GAME_DEFS.map((g) => (
          <button key={g.k} className="game-tile" style={{ background: g.bg, color: g.dark ? "#fff" : undefined }} onClick={() => begin(g)}>
            {g.tag && <span className="tag" style={g.dark ? { background: "rgba(255,255,255,.18)" } : {}}>{g.tag}</span>}
            <span className="ge">{g.e}</span>
            <div><h4>{g.n}</h4><p>{g.d}</p></div>
          </button>
        ))}
      </div>

      {done.length > 0 && (<>
        <div className="sec"><h2>Recent results</h2></div>
        <div className="list">
          {done.slice(0, 12).map((g) => (
            <button key={g.id} className="li" onClick={() => setOpen(g.id)}>
              <span style={{ fontSize: 22 }}>{DEFS[g.type]?.e}</span>
              <span className="grow">{DEFS[g.type]?.n}<div className="tiny muted">{timeAgo(g.endedAt)} ago</div></span>
              <span className="val">{DEFS[g.type]?.coop ? `💞 ${g.scores[me]} matched` : g.winner === "tie" ? "🤝 Tie" : g.winner === me ? "👑 You" : `👑 ${partner?.name}`} · {g.scores[me]}–{g.scores[partnerId]}</span>
            </button>
          ))}
        </div>
      </>)}

      <Sheet open={!!level} onClose={() => setLevel(null)} title="Choose your spice">
        <p className="muted" style={{ fontWeight: 600, marginBottom: 14 }}>Cards stay at or just under this level.</p>
        <div className="col">
          {[["🍬", "Sweet", "Cute and silly"], ["💭", "Deep", "Get to know each other"], ["😏", "Flirty", "Things heat up"], ["🌶️", "Spicy", "After dark only"]].map(([e, n, d], i) => (
            <button key={n} className="env-card" onClick={() => { const def = level; setLevel(null); begin(def, { level: i }); }}>
              <div className="env-ic" style={{ background: ["#FFF0F3", "#EEF1FF", "#FFF0E0", "#FFE0E0"][i] }}>{e}</div>
              <div className="grow"><b>{n}</b><div className="tiny muted">{d}</div></div>
              <Icon name="right" />
            </button>
          ))}
        </div>
      </Sheet>

      <GameSheet id={open} onClose={() => setOpen(null)} onRematch={(def, opts) => { setOpen(null); setTimeout(() => begin(def, opts), 350); }} />
    </div>
  );
}

function GameSheet({ id, onClose, onRematch }) {
  const games = useCol("games");
  const { me, partnerId, my, partner } = useMe();
  const s = id ? games[id] : null;
  const def = s && DEFS[s.type];
  useEffect(() => { if (!id) return; store.fast++; return () => { store.fast = Math.max(0, store.fast - 1); }; }, [id]);
  useEffect(() => { if (s?.status === "done") { awardGame(s, me); if (s.winner === me) burst("confetti"); } }, [s?.status]);
  const P = { [me]: my, [partnerId]: partner };
  const mv = (fn) => move(s, fn, DEFS);
  const Comp = def?.comp;
  return (
    <Sheet open={!!s} onClose={onClose} full title={def ? `${def.e} ${def.n}` : ""}>
      {s && (<>
        {!def.coop && (
          <div className="scoreboard" style={{ marginBottom: 18 }}>
            <div className="sb-side"><Avatar p={my} size={40} /><div><div className="sb-score">{s.scores[me]}</div><div className="sb-name">You {s.turn === me && <span className="turn-dot" />}</div></div></div>
            <div className="sb-mid">{s.status === "done" ? "FINAL" : "VS"}</div>
            <div className="sb-side r"><Avatar p={partner} size={40} /><div><div className="sb-score">{s.scores[partnerId]}</div><div className="sb-name">{s.turn === partnerId && <span className="turn-dot" />} {partner?.name}</div></div></div>
          </div>
        )}
        {s.status === "done" ? <Results s={s} def={def} P={P} me={me} them={partnerId} onRematch={() => onRematch(def, s.data?.level !== undefined ? { level: s.data.level } : undefined)} /> : <Comp s={s} me={me} them={partnerId} P={P} mv={mv} />}
      </>)}
    </Sheet>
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
        <p className="muted" style={{ fontWeight: 600, margin: "6px 0 18px" }}>You both said yes to…</p>
        <div className="col" style={{ textAlign: "left" }}>{items.length ? items.map((t) => <div key={t} className="card" style={{ padding: 14, fontWeight: 700 }}>😍 {t}</div>) : <p className="muted">No overlap this time. Try another round 😂</p>}</div>
        <button className="btn" style={{ marginTop: 20 }} onClick={onRematch}>New deck</button>
      </div>);
    }
    const list = s.type === "wyr" ? WOULD_YOU_RATHER : THIS_OR_THAT;
    const pct = Math.round((m / total) * 100);
    return (<div className="crown-screen">
      <div className="big">{pct >= 75 ? "💞" : pct >= 50 ? "💗" : "😂"}</div>
      <h2>{pct}% in sync</h2>
      <p className="muted" style={{ fontWeight: 600, margin: "6px 0 18px" }}>{pct >= 75 ? "Basically the same person." : pct >= 50 ? "Opposites attract, kind of." : "Chaos couple energy."}</p>
      <div className="col" style={{ textAlign: "left" }}>
        {s.data.qs.map((qi, i) => { const q = list[qi]; const a = s.data.picks[i]?.[me], b = s.data.picks[i]?.[them]; return (
          <div key={i} className="card" style={{ padding: 12 }}>
            <div className="tiny muted" style={{ fontWeight: 700 }}>{q[0]} vs {q[1]}</div>
            <div className="row" style={{ marginTop: 6, fontWeight: 700, fontSize: 14 }}><span className="grow">You: {a === -1 ? "⏱️" : q[a]}</span><span className="grow">{P[them]?.name}: {b === -1 ? "⏱️" : q[b]}</span>{a === b && a !== -1 && "💞"}</div>
          </div>); })}
      </div>
      <button className="btn" style={{ marginTop: 20 }} onClick={onRematch}>Play again</button>
    </div>);
  }
  return (
    <div className="crown-screen">
      <div className="big">{w === "tie" ? "🤝" : "👑"}</div>
      <h2>{w === "tie" ? "It's a tie!" : `Long live ${P[w]?.crown || "Champ"} ${P[w]?.name}`}</h2>
      <p className="muted" style={{ fontWeight: 600, margin: "8px 0 4px" }}>{w === me ? "Bow down. You earned it." : w === "tie" ? "Too evenly matched. Rematch to settle it." : `${P[w]?.name} takes the crown this time.`}</p>
      <p className="row" style={{ justifyContent: "center", fontWeight: 700, marginTop: 8 }}><Coin /> +{w === me ? 30 : w === "tie" ? 20 : 15} coins for the baby fund</p>
      {s.type === "quiz" && <div className="col" style={{ marginTop: 18, textAlign: "left" }}>{s.data.log.map((l, i) => <div key={i} className="card" style={{ padding: 12 }}><div className="tiny muted" style={{ fontWeight: 700 }}>{P[l.who]?.name} {l.ok ? "✅" : "❌"}</div><b>{l.q}</b><div className="tiny">Answer: {l.a}{l.g ? ` · said "${l.g}"` : ""}</div></div>)}</div>}
      <button className="btn" style={{ marginTop: 22 }} onClick={onRematch}>{w === me ? "Defend the crown" : "Rematch 😤"}</button>
    </div>
  );
}
