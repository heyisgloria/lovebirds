import React, { useEffect, useMemo, useRef, useState } from "react";
import { store } from "../lib/store";
import { Icon, Avatar, toast, burst, haptic } from "../ui";
import { TRIVIA, KNOW_ME, WOULD_YOU_RATHER, THIS_OR_THAT, TRUTHS, DARES, SECRET_MATCH, DRAW_WORDS, EMOJI_PUZZLES } from "../data/content";
import { pickN, fuzzy, other, WaitCard, CluePips, shuffle } from "./engine";

const R = (a) => a[Math.floor(Math.random() * a.length)];
const LETTERS = ["A", "B", "C", "D"];

/* =========================================================
   1. QUIZ MASTER — your live trivia night with clue budgets
   ========================================================= */
function QuizMaster({ s, me, them, P, mv }) {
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
function TriviaDuel({ s, me, them, P, mv }) {
  const d = s.data;
  const qs = d.qs.map((i) => TRIVIA[i]);
  const myN = Object.keys(d.ans).filter((k) => d.ans[k][me] !== undefined).length;
  const [flash, setFlash] = useState(null);
  if (myN >= qs.length || flash === "done") {
    const theirN = Object.keys(d.ans).filter((k) => d.ans[k][them] !== undefined).length;
    return <WaitCard emoji="⏱️" title={`You scored ${qs.filter((q, i) => d.ans[i]?.[me] === q.c).length}/${qs.length}`} text={`Waiting for ${P[them]?.name} to finish (${theirN}/${qs.length})…`} />;
  }
  const i = myN;
  const q = qs[i];
  const cut = d.cut?.[i]?.[me] || [];
  const theirs = d.ans[i]?.[them];
  const pick = (c) => {
    if (flash !== null) return;
    haptic(15);
    setFlash(c);
    setTimeout(() => {
      setFlash(null);
      mv((n) => {
        n.data.ans[i] = { ...(n.data.ans[i] || {}), [me]: c };
        if (c === q.c) n.scores[me]++;
        const done = (u) => Object.keys(n.data.ans).filter((k) => n.data.ans[k][u] !== undefined).length >= qs.length;
        n.data.done = { [me]: done(me), [them]: done(them) };
        if (done(me) && done(them)) n.status = "done";
        else n.turn = !done(them) ? them : me;
      });
    }, 900);
  };
  const fifty = () => mv((n) => {
    const wrong = [0, 1, 2, 3].filter((x) => x !== q.c);
    n.data.cut = n.data.cut || {};
    n.data.cut[i] = { ...(n.data.cut[i] || {}), [me]: shuffle(wrong, Date.now()).slice(0, 2) };
    n.clues[me]--;
  });
  return (<>
    <div className="row"><div className="eyebrow grow">Question {i + 1} of {qs.length}</div><span className="tiny muted" style={{ fontWeight: 700 }}>50/50s <CluePips n={s.clues[me]} /></span></div>
    <h3 className="g-q">{q.q}</h3>
    {q.a.map((a, k) => (
      <button key={k} className={"opt" + (cut.includes(k) ? " gone" : "") + (flash !== null ? (k === q.c ? " right" : k === flash ? " wrong" : "") : "")} onClick={() => pick(k)}>
        <span className="k">{LETTERS[k]}</span>{a}
        {flash !== null && theirs === k && <span className="who"><Avatar p={P[them]} size={22} /></span>}
      </button>
    ))}
    <div className="row" style={{ marginTop: 14 }}>
      <button className="btn ghost sm" disabled={s.clues[me] <= 0 || cut.length > 0 || flash !== null} onClick={fifty}>✂️ 50/50</button>
      <span className="tiny muted grow" style={{ textAlign: "right", fontWeight: 700 }}>{theirs !== undefined ? `${P[them]?.name} already answered 👀` : ""}</span>
    </div>
  </>);
}

/* =========================================================
   3. WHO KNOWS WHO — answer for you, guess for them
   ========================================================= */
function KnowMe({ s, me, them, P, mv }) {
  const d = s.data;
  const qs = d.qs.map((i) => KNOW_ME[i]);
  const idx = qs.findIndex((_, i) => d.self[i]?.[me] === undefined || d.guess[i]?.[me] === undefined);
  if (idx === -1) return <WaitCard emoji="🔮" title="All done!" text={`Waiting for ${P[them]?.name} to finish, then we reveal who knows who better…`} />;
  const q = qs[idx];
  const step = d.self[idx]?.[me] === undefined ? "self" : "guess";
  const pick = (k) => mv((n) => {
    const key = step === "self" ? "self" : "guess";
    n.data[key][idx] = { ...(n.data[key][idx] || {}), [me]: k };
    const fin = (u) => qs.every((_, i) => n.data.self[i]?.[u] !== undefined && n.data.guess[i]?.[u] !== undefined);
    n.data.done = { [me]: fin(me), [them]: fin(them) };
    if (fin(me) && fin(them)) {
      qs.forEach((_, i) => { [me, them].forEach((u) => { const o = u === me ? them : me; if (n.data.guess[i][u] === n.data.self[i][o]) n.scores[u]++; }); });
      n.status = "done";
    } else n.turn = !fin(them) ? them : me;
  });
  return (<>
    <div className="eyebrow">{idx + 1} of {qs.length} · {step === "self" ? "About you" : `Guess ${P[them]?.name}'s answer`}</div>
    <h3 className="g-q">{step === "self" ? q.q : q.q.replace(/^My /, `${P[them]?.name}'s `).replace(/\bI\b/g, P[them]?.name).replace(/\bI'm\b/g, `${P[them]?.name} is`).replace(/\bmy\b/g, "their")}</h3>
    {q.a.map((a, k) => <button key={k} className="opt" onClick={() => pick(k)}><span className="k">{LETTERS[k]}</span>{a}</button>)}
    {step === "guess" && <p className="center tiny muted" style={{ marginTop: 12, fontWeight: 700 }}>You said: {q.a[d.self[idx][me]]}</p>}
  </>);
}

/* =========================================================
   4/5. WOULD YOU RATHER & THIS OR THAT — sync meter
   ========================================================= */
function PickGame({ s, me, them, P, mv, list, timed }) {
  const d = s.data;
  const qs = d.qs.map((i) => list[i]);
  const idx = qs.findIndex((_, i) => d.picks[i]?.[me] === undefined);
  const [left, setLeft] = useState(5);
  useEffect(() => {
    if (!timed || idx === -1) return;
    setLeft(5);
    const t = setInterval(() => setLeft((x) => { if (x <= 1) { clearInterval(t); pick(-1); return 0; } return x - 1; }), 1000);
    return () => clearInterval(t);
  }, [idx]);
  const pick = (k) => mv((n) => {
    if (n.data.picks[idx]?.[me] !== undefined) return;
    n.data.picks[idx] = { ...(n.data.picks[idx] || {}), [me]: k };
    const fin = (u) => qs.every((_, i) => n.data.picks[i]?.[u] !== undefined);
    n.data.done = { [me]: fin(me), [them]: fin(them) };
    if (fin(me) && fin(them)) {
      const m = qs.filter((_, i) => n.data.picks[i][me] === n.data.picks[i][them] && n.data.picks[i][me] !== -1).length;
      n.scores[me] = m; n.scores[them] = m; n.status = "done";
    } else n.turn = !fin(them) ? them : me;
  });
  if (idx === -1) return <WaitCard emoji="💞" title="Your picks are in!" text={`Waiting for ${P[them]?.name}… then we see how in sync you are.`} />;
  const q = qs[idx];
  const prevTheirs = idx > 0 && d.picks[idx - 1]?.[them] !== undefined ? d.picks[idx - 1] : null;
  return (<>
    <div className="row"><div className="eyebrow grow">{idx + 1} of {qs.length}</div>{timed && <span className="pill" style={{ fontVariantNumeric: "tabular-nums" }}>⏱ {left}s</span>}</div>
    <h3 className="g-q" style={{ textAlign: "center" }}>{timed ? "Quick! This or that?" : "Would you rather…"}</h3>
    <div className="wyr">
      <button className="wyr-o a" onClick={() => pick(0)}>{q[0]}</button>
      <span className="wyr-or">OR</span>
      <button className="wyr-o b" onClick={() => pick(1)}>{q[1]}</button>
    </div>
    {prevTheirs && <p className="center tiny muted" style={{ marginTop: 14, fontWeight: 700 }}>Last one: {prevTheirs[me] === prevTheirs[them] ? "you matched! 💞" : `${P[them]?.name} picked differently 👀`}</p>}
  </>);
}
const WYR = (p) => <PickGame {...p} list={WOULD_YOU_RATHER} />;
const TOT = (p) => <PickGame {...p} list={THIS_OR_THAT} timed />;

/* =========================================================
   6. TWO TRUTHS & A LIE
   ========================================================= */
function TwoTruths({ s, me, them, P, mv }) {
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
    n.data.log.push({ ok, g: me, w: d.writer, lie: d.st[d.lie] });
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
function DrawGuess({ s, me, them, P, mv }) {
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
      n.data.log.push({ ok, g: me, w: d.word, img: d.img });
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
   ========================================================= */
function EmojiDecode({ s, me, them, P, mv }) {
  const d = s.data;
  const qs = d.qs.map((i) => EMOJI_PUZZLES[i]);
  const idx = qs.findIndex((_, i) => d.ans[i]?.[me] === undefined);
  const [g, setG] = useState("");
  const [hint, setHint] = useState(false);
  const [res, setRes] = useState(null);
  useEffect(() => { setHint(false); setG(""); }, [idx]);
  if (idx === -1 && !res) return <WaitCard emoji="🧩" title={`You decoded ${qs.filter((q, i) => d.ans[i]?.[me]).length}/${qs.length}`} text={`Waiting for ${P[them]?.name}…`} />;
  const q = res ? qs[res.i] : qs[idx];
  const submit = (skip) => {
    const ok = !skip && q.a.some((a) => fuzzy(g, a));
    setRes({ ok, i: idx });
    setTimeout(() => {
      setRes(null);
      mv((n) => {
        n.data.ans[idx] = { ...(n.data.ans[idx] || {}), [me]: ok };
        if (ok) n.scores[me]++;
        if (hint) n.clues[me]--;
        const fin = (u) => qs.every((_, i) => n.data.ans[i]?.[u] !== undefined);
        n.data.done = { [me]: fin(me), [them]: fin(them) };
        if (fin(me) && fin(them)) n.status = "done"; else n.turn = !fin(them) ? them : me;
      });
    }, 1100);
  };
  return (<>
    <div className="row"><div className="eyebrow grow">{(res ? res.i : idx) + 1} of {qs.length} · {q.k}</div><span className="tiny muted" style={{ fontWeight: 700 }}>Hints <CluePips n={s.clues[me]} /></span></div>
    <div className="emoji-q">{q.e}</div>
    {res ? <div className={"opt " + (res.ok ? "right" : "wrong")} style={{ justifyContent: "center" }}>{res.ok ? "✅ Yes!" : "❌"} It's "{q.a[0]}"</div> : (<>
      {hint && <div className="clue" style={{ marginBottom: 10 }}>💡 Starts with "{q.a[0][0].toUpperCase()}" · {q.a[0].split(" ").length} word{q.a[0].split(" ").length > 1 ? "s" : ""}</div>}
      <input className="field" value={g} onChange={(e) => setG(e.target.value)} placeholder="What is it?" onKeyDown={(e) => e.key === "Enter" && g.trim() && submit()} />
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn plain sm" onClick={() => submit(true)}>Skip</button>
        <button className="btn ghost sm" disabled={hint || s.clues[me] <= 0} onClick={() => setHint(true)}>💡 Hint</button>
        <button className="btn sm grow" disabled={!g.trim()} onClick={() => submit()}>Submit</button>
      </div>
    </>)}
  </>);
}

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
function HeartsRow({ s, me, them, P, mv }) {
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
function TruthDare({ s, me, them, P, mv }) {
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
        n.data.log.push({ who: me, card: d.card.text, chicken: true });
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
    n.data.log.push({ who: d.player, card: d.card.text, resp: d.resp, hearts: h });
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
function SecretMatch({ s, me, them, P, mv }) {
  const d = s.data;
  const items = d.qs.map((i) => SECRET_MATCH[i]);
  const idx = items.findIndex((_, i) => d.votes[i]?.[me] === undefined);
  const [anim, setAnim] = useState(null);
  if (idx === -1) return <WaitCard emoji="🤫" title="Your answers are locked" text={`${P[them]?.name} can't see your answers. Only your mutual yeses get revealed.`} />;
  const vote = (v) => {
    setAnim(v ? "out-r" : "out-l"); haptic(15);
    setTimeout(() => {
      setAnim(null);
      mv((n) => {
        n.data.votes[idx] = { ...(n.data.votes[idx] || {}), [me]: v };
        const fin = (u) => items.every((_, i) => n.data.votes[i]?.[u] !== undefined);
        n.data.done = { [me]: fin(me), [them]: fin(them) };
        if (fin(me) && fin(them)) { const m = items.filter((_, i) => n.data.votes[i][me] && n.data.votes[i][them]).length; n.scores[me] = m; n.scores[them] = m; n.status = "done"; }
        else n.turn = !fin(them) ? them : me;
      });
    }, 280);
  };
  return (<>
    <div className="eyebrow center" style={{ justifyContent: "center" }}>{idx + 1} of {items.length} · 🔒 Totally private</div>
    <div className={"swipe-card " + (anim || "")} style={{ marginTop: 14 }}>{items[idx]}</div>
    <div className="row" style={{ marginTop: 18, justifyContent: "center", gap: 18 }}>
      <button className="icon-btn" style={{ width: 70, height: 70, fontSize: 30 }} onClick={() => vote(false)} aria-label="No">🙅</button>
      <button className="icon-btn" style={{ width: 70, height: 70, fontSize: 30 }} onClick={() => vote(true)} aria-label="Yes">😍</button>
    </div>
    <p className="center tiny muted" style={{ marginTop: 12, fontWeight: 700 }}>Nobody gets rejected. Only "both said yes" shows up.</p>
  </>);
}

/* =========================================================
   Definitions
   ========================================================= */
export const GAME_DEFS = [
  { k: "quiz", n: "Quiz Master", e: "🎤", d: "Your trivia night. Ask, give clues, crown a winner", bg: "linear-gradient(150deg,#FFD1DB,#FFB0C0)", tag: "Live", comp: QuizMaster, clues: 3, invite: "You ask, I answer, then we swap. Limited clues!",
    init: (me) => ({ turn: me, data: { phase: "ask", asker: me, round: 1, max: 6, shown: 0, log: [] } }) },
  { k: "trivia", n: "Trivia Duel", e: "🧠", d: "Same 8 questions. Who's smarter?", bg: "linear-gradient(150deg,#D7E6FF,#B4CCFF)", comp: TriviaDuel, clues: 2, simultaneous: true,
    init: (me, p, id) => ({ turn: p, data: { qs: pickN(TRIVIA.length, 8, id), ans: {}, cut: {}, done: {} } }) },
  { k: "knowme", n: "Who Knows Who", e: "🔮", d: "Answer for you, guess for them", bg: "linear-gradient(150deg,#E6DAFF,#CDB8FF)", comp: KnowMe, simultaneous: true,
    init: (me, p, id) => ({ turn: p, data: { qs: pickN(KNOW_ME.length, 6, id), self: {}, guess: {}, done: {} } }) },
  { k: "wyr", n: "Would You Rather", e: "🤔", d: "8 rounds. How in sync are you?", bg: "linear-gradient(150deg,#FFE7B8,#FFD27A)", comp: WYR, simultaneous: true, coop: true,
    init: (me, p, id) => ({ turn: p, data: { qs: pickN(WOULD_YOU_RATHER.length, 8, id), picks: {}, done: {} } }) },
  { k: "tot", n: "This or That", e: "⚡", d: "Rapid fire, 5 seconds each", bg: "linear-gradient(150deg,#C9F1E2,#9FE3C8)", comp: TOT, simultaneous: true, coop: true,
    init: (me, p, id) => ({ turn: p, data: { qs: pickN(THIS_OR_THAT.length, 10, id), picks: {}, done: {} } }) },
  { k: "ttl", n: "Two Truths & a Lie", e: "🤥", d: "Can you fool your own partner?", bg: "linear-gradient(150deg,#FFDCC8,#FFBE9C)", comp: TwoTruths,
    init: (me) => ({ turn: me, data: { phase: "write", writer: me, round: 1, max: 4, log: [] } }) },
  { k: "draw", n: "Draw & Guess", e: "🎨", d: "Doodle it, they guess it", bg: "linear-gradient(150deg,#FFF0B3,#FFE070)", comp: DrawGuess,
    init: (me) => ({ turn: me, data: { phase: "draw", drawer: me, round: 1, max: 4, log: [] } }) },
  { k: "emoji", n: "Emoji Decode", e: "🧩", d: "Movies & songs in emojis", bg: "linear-gradient(150deg,#D4F2FF,#A8E2FF)", comp: EmojiDecode, clues: 2, simultaneous: true,
    init: (me, p, id) => ({ turn: p, data: { qs: pickN(EMOJI_PUZZLES.length, 6, id), ans: {}, done: {} } }) },
  { k: "row", n: "Hearts in a Row", e: "💞", d: "Get 4 hearts in a row first", bg: "linear-gradient(150deg,#FFD6E0,#FFC2A8)", comp: HeartsRow,
    init: (me) => ({ turn: me, data: { board: Array(42).fill(null), last: -1 } }) },
  { k: "tod", n: "Truth or Dare", e: "😈", d: "Pick your spice level", bg: "linear-gradient(150deg,#FFC9C9,#FF9E9E)", tag: "🌶️", comp: TruthDare, needsLevel: true,
    init: (me, p, id, o) => ({ turn: me, data: { phase: "choose", player: me, round: 1, max: 6, level: o.level ?? 1, log: [] } }) },
  { k: "match", n: "Secret Match", e: "🤫", d: "Only mutual yeses get revealed", bg: "linear-gradient(150deg,#3A1F28,#6B2A3D)", tag: "18+", dark: true, comp: SecretMatch, simultaneous: true, coop: true,
    init: (me, p, id) => ({ turn: p, data: { qs: pickN(SECRET_MATCH.length, 16, id), votes: {}, done: {} } }) },
];
export const DEFS = Object.fromEntries(GAME_DEFS.map((g) => [g.k, g]));

/* =========================================================
   Demo bots (simulated partner in preview mode)
   ========================================================= */
export function botMove(s, bot) {
  const d = s.data;
  const me = other(s, bot);
  const done = () => { };
  switch (s.type) {
    case "quiz":
      if (d.phase === "ask" && d.asker === bot) { const t = R(TRIVIA); d.q = { text: t.q, answer: t.a[t.c], clues: [t.hint, `Starts with "${t.a[t.c][0]}"`] }; d.phase = "answer"; d.shown = 0; s.turn = me; return s; }
      if (d.phase === "answer" && other(s, d.asker) === bot) { const ok = Math.random() < 0.6; if (Math.random() < 0.35 && s.clues[bot] > 0 && d.q.clues.length) { d.shown++; s.clues[bot]--; } d.guess = ok ? d.q.answer : R(["no idea 😭", "pizza?", "your mum", "2009", "Paris"]); d.phase = "judge"; s.turn = d.asker; return s; }
      if (d.phase === "judge" && d.asker === bot) { const ok = fuzzy(d.guess, d.q.answer); const ans = other(s, bot); if (ok) s.scores[ans]++; d.log.push({ q: d.q.text, a: d.q.answer, g: d.guess, ok, who: ans }); d.round++; if (d.round > d.max) { s.status = "done"; return s; } d.asker = ans; d.phase = "ask"; d.q = null; s.turn = ans; return s; }
      return null;
    case "trivia": {
      d.qs.forEach((qi, i) => { if (d.ans[i]?.[bot] === undefined) { const q = TRIVIA[qi]; const c = Math.random() < 0.62 ? q.c : Math.floor(Math.random() * 4); d.ans[i] = { ...(d.ans[i] || {}), [bot]: c }; if (c === q.c) s.scores[bot]++; } });
      return simulFinish(s, bot, me, (u) => d.qs.every((_, i) => d.ans[i]?.[u] !== undefined));
    }
    case "knowme": {
      d.qs.forEach((_, i) => { d.self[i] = { ...(d.self[i] || {}), [bot]: d.self[i]?.[bot] ?? Math.floor(Math.random() * 4) }; d.guess[i] = { ...(d.guess[i] || {}), [bot]: d.guess[i]?.[bot] ?? (Math.random() < 0.5 && d.self[i]?.[me] !== undefined ? d.self[i][me] : Math.floor(Math.random() * 4)) }; });
      const fin = (u) => d.qs.every((_, i) => d.self[i]?.[u] !== undefined && d.guess[i]?.[u] !== undefined);
      if (fin(me)) { s.scores = { [me]: 0, [bot]: 0 }; d.qs.forEach((_, i) => [me, bot].forEach((u) => { const o = u === me ? bot : me; if (d.guess[i][u] === d.self[i][o]) s.scores[u]++; })); }
      return simulFinish(s, bot, me, fin);
    }
    case "wyr": case "tot": case "match": {
      const key = s.type === "match" ? "votes" : "picks";
      d.qs.forEach((_, i) => { if (d[key][i]?.[bot] === undefined) { const mine = d[key][i]?.[me]; const v = s.type === "match" ? (mine !== undefined && Math.random() < 0.7 ? mine : Math.random() < 0.55) : (mine !== undefined && Math.random() < 0.65 ? mine : Math.floor(Math.random() * 2)); d[key][i] = { ...(d[key][i] || {}), [bot]: v }; } });
      const fin = (u) => d.qs.every((_, i) => d[key][i]?.[u] !== undefined);
      if (fin(me)) { const m = d.qs.filter((_, i) => (s.type === "match" ? d[key][i][me] && d[key][i][bot] : d[key][i][me] === d[key][i][bot] && d[key][i][me] !== -1)).length; s.scores = { [me]: m, [bot]: m }; }
      return simulFinish(s, bot, me, fin);
    }
    case "emoji": {
      d.qs.forEach((_, i) => { if (d.ans[i]?.[bot] === undefined) { const ok = Math.random() < 0.55; d.ans[i] = { ...(d.ans[i] || {}), [bot]: ok }; if (ok) s.scores[bot]++; } });
      return simulFinish(s, bot, me, (u) => d.qs.every((_, i) => d.ans[i]?.[u] !== undefined));
    }
    case "ttl":
      if (d.phase === "write" && d.writer === bot) { d.st = R([["I've been to 5 countries", "I can't swim", "I cried at Up"], ["I hate pineapple on pizza", "I once met a celebrity", "I've never broken a bone"], ["I sleep with socks on", "I can play piano", "I've eaten a bug"]]); d.lie = Math.floor(Math.random() * 3); d.phase = "guess"; s.turn = me; return s; }
      if (d.phase === "guess" && other(s, d.writer) === bot) { const k = Math.random() < 0.45 ? d.lie : Math.floor(Math.random() * 3); const ok = k === d.lie; if (ok) s.scores[bot]++; else s.scores[d.writer]++; d.log.push({ ok, g: bot, w: d.writer, lie: d.st[d.lie] }); d.round++; if (d.round > d.max) { s.status = "done"; return s; } d.writer = bot; d.phase = "write"; s.turn = bot; return s; }
      return null;
    case "draw":
      if (d.phase === "draw" && d.drawer === bot) { d.word = R(["heart", "sun", "cat", "house"]); d.img = DEMO_DRAW[d.word]; d.tries = 0; d.phase = "guess"; s.turn = me; return s; }
      if (d.phase === "guess" && other(s, d.drawer) === bot) { const ok = Math.random() < 0.7; d.tries = ok ? 1 : 3; if (ok) { s.scores[bot] += 2; s.scores[d.drawer] += 1; } d.log.push({ ok, g: bot, w: d.word, img: d.img }); d.round++; if (d.round > d.max) { s.status = "done"; return s; } d.drawer = bot; d.phase = "draw"; s.turn = bot; d.img = null; return s; }
      return null;
    case "row": {
      if (s.turn !== bot) return null;
      const cols = [3, 2, 4, 1, 5, 0, 6].filter((c) => !d.board[c]);
      const tryCol = (c, u) => { let y = 5; while (y >= 0 && d.board[y * 7 + c]) y--; if (y < 0) return false; const b = [...d.board]; b[y * 7 + c] = u; return winLine(b) ? y : false; };
      let col = cols.find((c) => tryCol(c, bot) !== false) ?? cols.find((c) => tryCol(c, me) !== false) ?? (Math.random() < 0.5 ? cols[0] : R(cols));
      let y = 5; while (y >= 0 && d.board[y * 7 + col]) y--;
      d.board[y * 7 + col] = bot; d.last = y * 7 + col;
      if (winLine(d.board)) { s.scores[bot] = 1; s.status = "done"; } else if (d.board.every(Boolean)) s.status = "done"; else s.turn = me;
      return s;
    }
    case "tod":
      if (d.phase === "choose" && d.player === bot) { const kind = R(["truth", "dare"]); const pool = (kind === "truth" ? TRUTHS : DARES).filter(([l]) => l <= d.level); d.card = { kind, text: R(pool)[1] }; d.phase = "respond"; return s; }
      if (d.phase === "respond" && d.player === bot) { d.resp = d.card.kind === "truth" ? R(["Okay fine… it was you, it's always been you 🙈", "I'm not answering that 😂 jk… yes.", "Honestly? The way you laugh."]) : "✅ Done, check the chat 😏"; d.phase = "rate"; s.turn = me; return s; }
      if (d.phase === "rate" && other(s, d.player) === bot) { const h = 2 + Math.floor(Math.random() * 2); s.scores[d.player] += h; d.log.push({ who: d.player, card: d.card.text, resp: d.resp, hearts: h }); d.round++; if (d.round > d.max) { s.status = "done"; return s; } d.player = bot; d.phase = "choose"; s.turn = bot; return s; }
      return null;
  }
  return null;
}
function simulFinish(s, bot, me, fin) {
  s.data.done = { [me]: fin(me), [bot]: true };
  if (fin(me)) s.status = "done"; else s.turn = me;
  return s;
}
const svgURL = (inner) => "data:image/svg+xml," + encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 200'><rect width='200' height='200' fill='#fff'/><g fill='none' stroke='#2B1E1A' stroke-width='5' stroke-linecap='round' stroke-linejoin='round'>${inner}</g></svg>`);
const DEMO_DRAW = {
  heart: svgURL("<path d='M100 160c-40-28-62-52-62-80a30 30 0 0 1 62-12 30 30 0 0 1 62 12c0 28-22 52-62 80z' stroke='#F0506E'/>"),
  sun: svgURL("<circle cx='100' cy='100' r='34' stroke='#FF9F43'/><path d='M100 30v20M100 150v20M30 100h20M150 100h20M50 50l14 14M136 136l14 14M150 50l-14 14M64 136l-14 14' stroke='#FF9F43'/>"),
  cat: svgURL("<circle cx='100' cy='110' r='45'/><path d='M62 85 60 45l30 25M138 85l2-40-30 25'/><circle cx='84' cy='105' r='3'/><circle cx='116' cy='105' r='3'/><path d='M92 122q8 6 16 0M60 118H30M60 126l-28 8M140 118h30M140 126l28 8'/>"),
  house: svgURL("<path d='M45 100l55-50 55 50M60 90v70h80V90'/><rect x='88' y='120' width='24' height='40'/>"),
};
