import React, { useEffect, useMemo, useRef, useState } from "react";
import { store } from "../lib/store";
import { Icon, Avatar, toast, burst, haptic } from "../ui";
import { TRIVIA, KNOW_ME, WOULD_YOU_RATHER, THIS_OR_THAT, TRUTHS, DARES, SECRET_MATCH, DRAW_WORDS, EMOJI_PUZZLES } from "../data/content";
import { pickN, fuzzy, other, WaitCard, CluePips, shuffle } from "./engine";
export { winLine };

const R = (a) => a[Math.floor(Math.random() * a.length)];
const LETTERS = ["A", "B", "C", "D"];

/* =========================================================
   1. QUIZ MASTER — your live trivia night with clue budgets
   ========================================================= */
export function QuizMaster({ s, me, them, P, mv }) {
  const d = s.data;
  const [form, setForm] = useState({ q: "", a: "", c1: "", c2: "", c3: "" });
  const [guess, setGuess] = useState("");
  const answerer = other(s, d.asker);
  const last = d.log[d.log.length - 1];

  const banner = last && (
    <div className="banner" style={{ marginBottom: 12, background: last.ok ? "#D9F5E6" : "#FFE6E6", color: last.ok ? "#146B3A" : "#A2262A" }}>
      <span style={{ fontSize: 22 }}>{last.ok ? "✅" : "❌"}</span>
      <span>{P[last.who]?.name} {last.ok ? "got it!" : "missed it."} "{last.q}" → <b>{last.a}</b>{last.g ? ` (said "${last.g}")` : ""}</span>
    </div>
  );

  if (d.phase === "ask") {
    if (d.asker !== me) return <>{banner}<WaitCard emoji="🤔" title={`${P[d.asker]?.name} is writing a question…`} text="Get your brain ready. Clues are limited!" /></>;
    const surprise = () => {
      const t = R(TRIVIA);
      const wrong = t.a.filter((_, i) => i !== t.c);
      const two = shuffle([t.a[t.c], R(wrong)], Date.now());
      setForm({ q: t.q, a: t.a[t.c], c1: t.hint, c2: `It's either ${two[0]} or ${two[1]}`, c3: `Starts with "${t.a[t.c][0]}"` });
    };
    const sendQ = () => mv((n) => {
      n.data.q = { text: form.q.trim(), answer: form.a.trim(), clues: [form.c1, form.c2, form.c3].map((x) => x.trim()).filter(Boolean) };
      n.data.phase = "answer"; n.data.shown = 0; n.turn = answerer;
    });
    return (<>
      {banner}
      <div className="eyebrow">Round {d.round} of {d.max} · You're asking</div>
      <h3 className="g-q" style={{ fontSize: 24 }}>Ask {P[answerer]?.name} anything</h3>
      <button className="btn ghost" onClick={surprise}>🎲 Give me a random question</button>
      <span className="label">Question</span>
      <textarea className="field" style={{ minHeight: 80 }} value={form.q} onChange={(e) => setForm({ ...form, q: e.target.value })} placeholder="e.g. What did I eat on our first date?" />
      <span className="label">The right answer</span>
      <input className="field" value={form.a} onChange={(e) => setForm({ ...form, a: e.target.value })} placeholder="Only you can see this" />
      <span className="label">Clues (they can unlock these, but they only get {s.clues[answerer]} for the whole game)</span>
      <div className="col">
        {["c1", "c2", "c3"].map((k, i) => <input key={k} className="field" value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} placeholder={`Clue ${i + 1}${i ? " (optional)" : ""}`} />)}
      </div>
      <button className="btn" style={{ marginTop: 16 }} disabled={!form.q.trim() || !form.a.trim()} onClick={sendQ}>Send question 🎯</button>
    </>);
  }
  if (d.phase === "answer") {
    if (answerer !== me) return <>{banner}<WaitCard emoji="🧠" title={`${P[answerer]?.name} is thinking…`} text={`"${d.q.text}" · ${d.shown} clue${d.shown === 1 ? "" : "s"} used`} /></>;
    const useClue = () => mv((n) => { n.data.shown++; n.clues[me]--; });
    const lock = (pass) => mv((n) => { n.data.guess = pass ? "" : guess.trim(); n.data.passed = !!pass; n.data.phase = "judge"; n.turn = d.asker; });
    return (<>
      {banner}
      <div className="eyebrow">Round {d.round} of {d.max} · {P[d.asker]?.name} asks</div>
      <h3 className="g-q">{d.q.text}</h3>
      {d.q.clues.slice(0, d.shown).map((c, i) => <div key={i} className="clue">💡 <span>{c}</span></div>)}
      <div className="row" style={{ margin: "14px 0" }}>
        <span className="tiny muted grow" style={{ fontWeight: 700 }}>Clues left this game: <CluePips n={s.clues[me]} /></span>
        <button className="btn xs ghost" disabled={s.clues[me] <= 0 || d.shown >= d.q.clues.length} onClick={useClue}>Use a clue 💡</button>
      </div>
      <input className="field" value={guess} onChange={(e) => setGuess(e.target.value)} placeholder="Your answer…" autoFocus />
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn plain" style={{ width: 110 }} onClick={() => lock(true)}>Pass</button>
        <button className="btn grow" disabled={!guess.trim()} onClick={() => lock(false)}>Lock answer</button>
      </div>
    </>);
  }
  if (d.phase === "judge") {
    if (d.asker !== me) return <>{banner}<WaitCard emoji="⚖️" title={`${P[d.asker]?.name} is judging…`} text={`You said: "${d.guess || "(passed)"}"`} /></>;
    const auto = fuzzy(d.guess, d.q.answer);
    const judge = (ok) => mv((n) => {
      if (ok) n.scores[answerer]++;
      n.data.log.push({ q: d.q.text, a: d.q.answer, g: d.guess, ok, who: answerer });
      n.data.round++;
      if (n.data.round > d.max) { n.status = "done"; return; }
      n.data.asker = answerer; n.data.phase = "ask"; n.data.q = null; n.turn = answerer;
    });
    return (<>
      <div className="eyebrow">You're the judge</div>
      <h3 className="g-q" style={{ fontSize: 22 }}>{d.q.text}</h3>
      <div className="grid2">
        <div className="card center"><div className="tiny muted" style={{ fontWeight: 700 }}>THEY SAID</div><b style={{ fontSize: 20 }}>{d.guess || "🙈 Passed"}</b></div>
        <div className="card center"><div className="tiny muted" style={{ fontWeight: 700 }}>ANSWER</div><b style={{ fontSize: 20 }}>{d.q.answer}</b></div>
      </div>
      {d.guess && <p className="center muted tiny" style={{ margin: "12px 0", fontWeight: 700 }}>{auto ? "Looks right to me ✨" : "Hmm, doesn't look like a match 🤔"} · you decide</p>}
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn plain grow" onClick={() => judge(false)}>❌ Wrong</button>
        <button className="btn grow" onClick={() => judge(true)}>✅ Correct</button>
      </div>
    </>);
  }
  return null;
}

/* =========================================================
   2. TRIVIA DUEL — same questions, both answer, 50/50 clues
   ========================================================= */
/* =========================================================
   6. TWO TRUTHS & A LIE
   ========================================================= */
export function TwoTruths({ s, me, them, P, mv }) {
  const d = s.data;
  const [st, setSt] = useState(["", "", ""]);
  const [lie, setLie] = useState(null);
  const guesser = other(s, d.writer);
  const last = d.log[d.log.length - 1];
  const banner = last && <div className="banner" style={{ marginBottom: 12 }}><span style={{ fontSize: 22 }}>{last.ok ? "🕵️" : "🎭"}</span><span>{last.ok ? `${P[last.g]?.name} caught the lie!` : `${P[last.w]?.name} fooled them!`} The lie was: <b>"{last.lie}"</b></span></div>;
  if (d.phase === "write") {
    if (d.writer !== me) return <>{banner}<WaitCard emoji="🤥" title={`${P[d.writer]?.name} is cooking up lies…`} text="Two truths and one lie are coming your way." /></>;
    return (<>
      {banner}
      <div className="eyebrow">Round {d.round} of {d.max} · Your turn to deceive 😈</div>
      <h3 className="g-q" style={{ fontSize: 24 }}>Write 2 truths & 1 lie, then tap the lie</h3>
      <div className="col">
        {st.map((v, i) => (
          <div key={i} className="row">
            <input className="field" value={v} onChange={(e) => { const c = [...st]; c[i] = e.target.value; setSt(c); }} placeholder={`Statement ${i + 1}`} />
            <button className={"chip" + (lie === i ? " acc" : "")} onClick={() => setLie(i)}>{lie === i ? "🤥 Lie" : "Lie?"}</button>
          </div>
        ))}
      </div>
      <button className="btn" style={{ marginTop: 16 }} disabled={st.some((x) => !x.trim()) || lie === null} onClick={() => mv((n) => { n.data.st = st.map((x) => x.trim()); n.data.lie = lie; n.data.phase = "guess"; n.turn = guesser; })}>Send to {P[guesser]?.name}</button>
    </>);
  }
  if (guesser !== me) return <WaitCard emoji="🔍" title={`${P[guesser]?.name} is investigating…`} text="Will they spot your lie?" />;
  const guess = (k) => mv((n) => {
    const ok = k === d.lie;
    if (ok) n.scores[me]++; else n.scores[d.writer]++;
    n.data.log.push({ ok, g: me, w: d.writer, lie: d.st[d.lie], st: d.st, pick: d.st[k] });
    n.data.round++;
    if (n.data.round > d.max) { n.status = "done"; return; }
    n.data.writer = me; n.data.phase = "write"; n.turn = me;
  });
  return (<>
    <div className="eyebrow">Round {d.round} of {d.max} · Spot {P[d.writer]?.name}'s lie</div>
    <h3 className="g-q" style={{ fontSize: 24 }}>Which one is the lie? 🤨</h3>
    {d.st.map((x, k) => <button key={k} className="opt" onClick={() => guess(k)}><span className="k">{k + 1}</span>{x}</button>)}
  </>);
}

/* =========================================================
   7. DRAW & GUESS
   ========================================================= */
export function DrawGuess({ s, me, them, P, mv }) {
  const d = s.data;
  const guesser = other(s, d.drawer);
  const last = d.log[d.log.length - 1];
  const banner = last && <div className="banner" style={{ marginBottom: 12 }}><img src={last.img} alt="" style={{ width: 44, height: 44, borderRadius: 10, objectFit: "cover", background: "#fff" }} /><span>{last.ok ? `${P[last.g]?.name} guessed "${last.w}"! 🎉` : `Nobody got "${last.w}" 😂`}</span></div>;
  if (d.phase === "draw") {
    if (d.drawer !== me) return <>{banner}<WaitCard emoji="🎨" title={`${P[d.drawer]?.name} is drawing…`} text="Prepare to guess. No judgment on their art skills 😂" /></>;
    return <>{banner}<DrawPad s={s} me={me} mv={mv} guesser={guesser} P={P} /></>;
  }
  if (guesser !== me) return <WaitCard emoji="🖼️" title={`${P[guesser]?.name} is guessing your masterpiece`} text={`The word: "${d.word}" · tries left: ${3 - d.tries}`} />;
  return <GuessPad s={s} me={me} mv={mv} P={P} />;
}
function DrawPad({ s, me, mv, guesser, P }) {
  const d = s.data;
  const words = useMemo(() => pickN(DRAW_WORDS.length, 3, s.id + d.round).map((i) => DRAW_WORDS[i]), [d.round]);
  const [word, setWord] = useState(null);
  const [color, setColor] = useState("#2B1E1A");
  const [busy, setBusy] = useState(false);
  const cv = useRef(), drawing = useRef(false), lastP = useRef(null), dirty = useRef(false);
  useEffect(() => {
    if (!word) return;
    const c = cv.current; c.width = 720; c.height = 720;
    const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 720, 720); x.lineCap = "round"; x.lineJoin = "round";
  }, [word]);
  const pos = (e) => { const r = cv.current.getBoundingClientRect(); return [(e.clientX - r.left) * (720 / r.width), (e.clientY - r.top) * (720 / r.height)]; };
  const down = (e) => { drawing.current = true; lastP.current = pos(e); cv.current.setPointerCapture(e.pointerId); };
  const moveP = (e) => {
    if (!drawing.current) return;
    const x = cv.current.getContext("2d"); const p = pos(e);
    x.strokeStyle = color; x.lineWidth = color === "#fff" ? 40 : 12;
    x.beginPath(); x.moveTo(...lastP.current); x.lineTo(...p); x.stroke(); lastP.current = p; dirty.current = true;
  };
  const clear = () => { const x = cv.current.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, 720, 720); };
  const send = async () => {
    setBusy(true);
    const small = document.createElement("canvas"); small.width = 400; small.height = 400;
    small.getContext("2d").drawImage(cv.current, 0, 0, 400, 400);
    const blob = await new Promise((r) => small.toBlob(r, "image/jpeg", 0.85));
    const url = await store.upload(blob);
    await mv((n) => { n.data.img = url; n.data.word = word; n.data.tries = 0; n.data.phase = "guess"; n.turn = guesser; });
    setBusy(false);
  };
  if (!word) return (<>
    <div className="eyebrow">Round {d.round} of {d.max} · You're drawing</div>
    <h3 className="g-q" style={{ fontSize: 24 }}>Pick a word to draw</h3>
    {words.map((w) => <button key={w} className="opt" onClick={() => setWord(w)}>✏️ {w}</button>)}
  </>);
  return (<>
    <div className="row" style={{ marginBottom: 10 }}><div className="eyebrow grow">Draw: <b style={{ color: "var(--accent)", fontSize: 14 }}>{word}</b></div><button className="btn xs plain" onClick={clear}>Clear</button></div>
    <div className="canvas-wrap"><canvas ref={cv} onPointerDown={down} onPointerMove={moveP} onPointerUp={() => (drawing.current = false)} /></div>
    <div className="palette">{["#2B1E1A", "#F0506E", "#FF9F43", "#FFD23F", "#3FA37C", "#3E86D6", "#8B6CF0", "#8D5524", "#fff"].map((c) => <button key={c} className={color === c ? "on" : ""} style={{ background: c }} onClick={() => setColor(c)} aria-label={c === "#fff" ? "Eraser" : c} />)}</div>
    <button className="btn" disabled={busy} onClick={send}>{busy ? "Sending…" : `Send to ${P[guesser]?.name} 🎨`}</button>
  </>);
}
function GuessPad({ s, me, mv, P }) {
  const d = s.data;
  const [g, setG] = useState("");
  const submit = () => mv((n) => {
    const ok = fuzzy(g, d.word) && norm2(g).length >= Math.min(3, d.word.length);
    n.data.tries++;
    if (ok || n.data.tries >= 3) {
      if (ok) { n.scores[me] += n.data.tries === 1 ? 2 : 1; n.scores[d.drawer] += 1; }
      n.data.log.push({ ok, g: me, w: d.word, img: d.img, drawer: d.drawer, tries: n.data.tries });
      n.data.round++;
      if (n.data.round > d.max) { n.status = "done"; return; }
      n.data.drawer = me; n.data.phase = "draw"; n.turn = me; n.data.img = null;
    } else n.data.lastWrong = g;
  });
  return (<>
    <div className="eyebrow">Round {d.round} of {d.max} · What did {P[d.drawer]?.name} draw?</div>
    <div className="canvas-wrap" style={{ marginTop: 10 }}><img src={d.img} alt="drawing" style={{ width: "100%", height: "100%", objectFit: "contain" }} /></div>
    <div className="center" style={{ margin: "12px 0", letterSpacing: 6, fontWeight: 700, fontSize: 20 }}>{d.word.split("").map((c) => (c === " " ? "  " : "_")).join(" ")}</div>
    {d.lastWrong && <p className="center tiny" style={{ color: "#C0392B", fontWeight: 700, marginBottom: 8 }}>"{d.lastWrong}" isn't it · {3 - d.tries} tries left</p>}
    <div className="row"><input className="field" value={g} onChange={(e) => setG(e.target.value)} placeholder="Your guess…" onKeyDown={(e) => e.key === "Enter" && g.trim() && (submit(), setG(""))} /><button className="btn sm" disabled={!g.trim()} onClick={() => { submit(); setG(""); }}>Guess</button></div>
  </>);
}
const norm2 = (s) => String(s).replace(/\s/g, "");

/* =========================================================
   8. EMOJI DECODE
/* =========================================================
   9. HEARTS IN A ROW (connect four style)
   ========================================================= */
function winLine(b, w = 7, h = 6) {
  const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = b[y * w + x]; if (!v) continue;
    for (const [dx, dy] of dirs) {
      const line = [0, 1, 2, 3].map((k) => [x + dx * k, y + dy * k]);
      if (line.every(([X, Y]) => X >= 0 && X < w && Y >= 0 && Y < h && b[Y * w + X] === v)) return line.map(([X, Y]) => Y * w + X);
    }
  }
  return null;
}
export function HeartsRow({ s, me, them, P, mv }) {
  const d = s.data;
  const myTurn = s.turn === me;
  const win = winLine(d.board);
  const drop = (col) => {
    if (!myTurn || s.status !== "active") return;
    let y = 5; while (y >= 0 && d.board[y * 7 + col]) y--;
    if (y < 0) return;
    haptic(20);
    mv((n) => {
      n.data.board[y * 7 + col] = me; n.data.last = y * 7 + col;
      if (winLine(n.data.board)) { n.scores[me] = 1; n.status = "done"; }
      else if (n.data.board.every(Boolean)) n.status = "done";
      else n.turn = them;
    });
  };
  const sym = (u) => (u === s.starter ? "❤️" : "💛");
  return (<>
    <div className="row" style={{ marginBottom: 12 }}>
      <span className="pill">{sym(me)} You</span><span className="pill ink">{sym(them)} {P[them]?.name}</span>
      <div className="grow" />
      <b style={{ fontSize: 14 }}>{s.status === "done" ? "" : myTurn ? "Your move!" : `${P[them]?.name}'s move…`}</b>
    </div>
    <div className="board">
      {d.board.map((v, i) => <button key={i} className={"cell" + (v ? (v === s.starter ? " p0" : " p1") : "") + (i === d.last ? " drop" : "") + (win?.includes(i) ? " win" : "")} onClick={() => drop(i % 7)}>{v ? sym(v) : ""}</button>)}
    </div>
    <p className="center tiny muted" style={{ marginTop: 12, fontWeight: 700 }}>Get 4 in a row: across, down or diagonal.</p>
  </>);
}

/* =========================================================
   10. TRUTH OR DARE (spice levels)
   ========================================================= */
export function TruthDare({ s, me, them, P, mv }) {
  const d = s.data;
  const [resp, setResp] = useState("");
  const rater = other(s, d.player);
  const last = d.log[d.log.length - 1];
  const banner = last && <div className="banner" style={{ marginBottom: 12 }}><span style={{ fontSize: 20 }}>{last.chicken ? "🐔" : "❤️".repeat(last.hearts)}</span><span><b>{P[last.who]?.name}</b> {last.chicken ? "chickened out!" : `· "${last.card}" → ${last.resp}`}</span></div>;
  if (d.phase === "choose") {
    if (d.player !== me) return <>{banner}<WaitCard emoji="😈" title={`${P[d.player]?.name} is choosing…`} text="Truth or dare? 👀" /></>;
    const choose = (kind) => mv((n) => {
      const pool = (kind === "truth" ? TRUTHS : DARES).filter(([l]) => l <= d.level && l >= Math.max(0, d.level - 1));
      const used = new Set(n.data.log.map((x) => x.card));
      const avail = pool.filter(([, t]) => !used.has(t));
      n.data.card = { kind, text: R(avail.length ? avail : pool)[1] }; n.data.phase = "respond";
    });
    return (<>
      {banner}
      <div className="eyebrow">Round {d.round} of {d.max}</div>
      <h3 className="g-q" style={{ textAlign: "center" }}>Truth or dare? 😏</h3>
      <div className="grid2">
        <button className="tod-card truth" style={{ minHeight: 160 }} onClick={() => choose("truth")}><span style={{ fontSize: 40 }}>🫢</span><p>Truth</p></button>
        <button className="tod-card dare" style={{ minHeight: 160 }} onClick={() => choose("dare")}><span style={{ fontSize: 40 }}>🔥</span><p>Dare</p></button>
      </div>
    </>);
  }
  if (d.phase === "respond") {
    if (d.player !== me) return <>{banner}<div className={"tod-card " + d.card.kind}><div className="eyebrow" style={{ color: "rgba(255,255,255,.8)" }}>{P[d.player]?.name} got a {d.card.kind}</div><p>{d.card.text}</p><span className="tiny" style={{ fontWeight: 700, opacity: .85 }}>Waiting for their answer… 👀</span></div></>;
    const done = (chicken) => mv((n) => {
      if (chicken) {
        n.scores[me] = Math.max(0, n.scores[me] - 1);
        n.data.log.push({ who: me, card: d.card.text, kind: d.card.kind, chicken: true });
        n.data.round++;
        if (n.data.round > d.max) { n.status = "done"; return; }
        n.data.player = them; n.data.phase = "choose"; n.turn = them;
      } else { n.data.resp = resp.trim() || "✅ Done (check the chat 😏)"; n.data.phase = "rate"; n.turn = them; }
    });
    return (<>
      <div className={"tod-card " + d.card.kind}><div className="eyebrow" style={{ color: "rgba(255,255,255,.8)" }}>Your {d.card.kind}</div><p>{d.card.text}</p></div>
      <textarea className="field" style={{ marginTop: 14 }} value={resp} onChange={(e) => setResp(e.target.value)} placeholder={d.card.kind === "truth" ? "Spill it…" : "Describe it, or do it in the chat and tap Done"} />
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn plain" style={{ width: 130 }} onClick={() => done(true)}>🐔 Chicken</button>
        <button className="btn grow" onClick={() => done(false)}>{resp.trim() ? "Send" : "Done ✓"}</button>
      </div>
    </>);
  }
  if (rater !== me) return <WaitCard emoji="⭐" title={`${P[rater]?.name} is rating you…`} text="Hope you went all in 😌" />;
  const rate = (h) => mv((n) => {
    n.scores[d.player] += h;
    n.data.log.push({ who: d.player, card: d.card.text, kind: d.card.kind, resp: d.resp, hearts: h });
    n.data.round++;
    if (n.data.round > d.max) { n.status = "done"; return; }
    n.data.player = me; n.data.phase = "choose"; n.turn = me;
  });
  return (<>
    <div className={"tod-card " + d.card.kind}><div className="eyebrow" style={{ color: "rgba(255,255,255,.8)" }}>{P[d.player]?.name}'s {d.card.kind}</div><p style={{ fontSize: 20 }}>{d.card.text}</p></div>
    <div className="card" style={{ marginTop: 14 }}><div className="eyebrow">Their answer</div><p style={{ fontWeight: 700, fontSize: 17, marginTop: 6 }}>{d.resp}</p></div>
    <h3 className="center" style={{ margin: "18px 0 10px", fontWeight: 700 }}>Rate it</h3>
    <div className="grid3">{[1, 2, 3].map((h) => <button key={h} className="choice" onClick={() => rate(h)}><span>{"❤️".repeat(h)}</span>{["Meh", "Cute", "Wow 🔥"][h - 1]}</button>)}</div>
  </>);
}

/* =========================================================
   11. SECRET MATCH — only mutual yeses are revealed
   ========================================================= */
const svgURL = (inner) => "data:image/svg+xml," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'><rect width='200' height='200' fill='#fff'/><g fill='none' stroke='#2B1E1A' stroke-width='5' stroke-linecap='round' stroke-linejoin='round'>${inner}</g></svg>`);
export const DEMO_DRAW = {
  heart: svgURL("<path d='M100 160c-40-28-62-52-62-80a30 30 0 0 1 62-12 30 30 0 0 1 62 12c0 28-22 52-62 80z' stroke='#F0506E'/>"),
  sun: svgURL("<circle cx='100' cy='100' r='34' stroke='#FF9F43'/><path d='M100 30v20M100 150v20M30 100h20M150 100h20M50 50l14 14M136 136l14 14M150 50l-14 14M64 136l-14 14' stroke='#FF9F43'/>"),
  cat: svgURL("<circle cx='100' cy='110' r='45'/><path d='M62 85 60 45l30 25M138 85l2-40-30 25'/><circle cx='84' cy='105' r='3'/><circle cx='116' cy='105' r='3'/><path d='M92 122q8 6 16 0M60 118H30M60 126l-28 8M140 118h30M140 126l28 8'/>"),
  house: svgURL("<path d='M45 100l55-50 55 50M60 90v70h80V90'/><rect x='88' y='120' width='24' height='40'/>"),
};

