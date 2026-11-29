// Turn-by-turn live games. Only the player whose turn it is can act; the other watches it happen live.
import React, { useEffect, useMemo, useState } from "react";
import { Avatar, haptic } from "../ui";
import { TRIVIA, KNOW_ME, WOULD_YOU_RATHER, THIS_OR_THAT, SECRET_MATCH, EMOJI_PUZZLES, MOST_LIKELY, NEVER_HAVE_I, HANGMAN_WORDS, MEMORY_EMOJIS } from "../data/content";
import { pickN, fuzzy, other, CluePips, shuffle } from "./engine";

const LETTERS = ["A", "B", "C", "D"];
export const turnOf = (s, i) => s.players[(s.players.indexOf(s.starter) + i) % 2];

function Watching({ P, who, text, emoji = "👀" }) {
  return <div className="watching"><span className="wdot" /> <Avatar p={P[who]} size={22} /> <b>{P[who]?.name}</b> {text} <span style={{ marginLeft: "auto" }}>{emoji}</span></div>;
}
function Result({ ok, children }) {
  return <div className={"banner " + (ok === true ? "good" : ok === false ? "bad" : "")} style={{ marginBottom: 12 }}>{children}</div>;
}
function Note({ s, me }) {
  if (!s.data.note || s.data.note.at < Date.now() - 20000) return null;
  return <div className="banner bad" style={{ marginBottom: 12 }}>🚫 {s.data.note.by === me ? "You left the app during your turn, so you got a new question." : s.data.note.text}</div>;
}
/** Pick a new unused question index for anti-cheat swaps. */
export function swapQuestion(n, len) {
  const used = new Set(n.data.qs);
  const free = [...Array(len).keys()].filter((x) => !used.has(x));
  if (free.length) n.data.qs[n.data.i] = free[Math.floor(Math.random() * free.length)];
}

/* ===== Trivia Duel: alternate questions, the other watches live ===== */
export function TriviaDuel({ s, me, them, P, mv }) {
  const d = s.data;
  const q = TRIVIA[d.qs[d.i]];
  const who = turnOf(s, d.i);
  const mine = who === me;
  const [flash, setFlash] = useState(null);
  const last = d.last;
  const cut = d.cut?.[d.i] || [];
  const pick = (c) => {
    if (!mine || flash !== null) return;
    haptic(15); setFlash(c);
    setTimeout(() => { setFlash(null); mv((n) => {
      const ok = c === q.c;
      if (ok) n.scores[me]++;
      n.data.last = { who: me, q: q.q, a: q.a[q.c], ok, pick: q.a[c] }; n.data.rounds = [...(n.data.rounds || []), n.data.last];
      n.data.i++;
      if (n.data.i >= n.data.qs.length) n.status = "done"; else n.turn = turnOf(n, n.data.i);
    }); }, 900);
  };
  const fifty = () => mv((n) => { n.data.cut = n.data.cut || {}; n.data.cut[d.i] = shuffle([0, 1, 2, 3].filter((x) => x !== q.c), Date.now()).slice(0, 2); n.clues[me]--; });
  return (<>
    <Note s={s} me={me} />
    {last && <Result ok={last.ok}>{last.ok ? "✅" : "❌"} {last.who === me ? "You" : P[last.who]?.name} {last.ok ? "got it" : `said ${last.pick}`}. Answer: <b>{last.a}</b></Result>}
    <div className="row"><div className="eyebrow grow">Question {d.i + 1} of {d.qs.length} · {mine ? "Your turn" : `${P[who]?.name}'s turn`}</div>{mine && <span className="tiny muted" style={{ fontWeight: 700 }}>50/50 <CluePips n={s.clues[me]} max={2} /></span>}</div>
    <h3 className="g-q">{q.q}</h3>
    {q.a.map((a, k) => (
      <button key={k} disabled={!mine} className={"opt" + (cut.includes(k) ? " gone" : "") + (flash !== null ? (k === q.c ? " right" : k === flash ? " wrong" : "") : "")} onClick={() => pick(k)}>
        <span className="k">{LETTERS[k]}</span>{a}
      </button>
    ))}
    {mine ? <button className="btn ghost sm" style={{ marginTop: 14 }} disabled={s.clues[me] <= 0 || cut.length > 0} onClick={fifty}>✂️ Use 50/50</button>
      : <Watching P={P} who={who} text="is answering…" emoji="🧠" />}
  </>);
}

/* ===== Who Knows Who: one answers about themselves, the other guesses ===== */
export function KnowMe({ s, me, them, P, mv }) {
  const d = s.data;
  const q = KNOW_ME[d.qs[d.i]];
  const subject = turnOf(s, d.i), guesser = other(s, subject);
  const step = d.step || "self";
  const actor = step === "self" ? subject : guesser;
  const pick = (k) => mv((n) => {
    if (step === "self") { n.data.self = k; n.data.step = "guess"; n.turn = guesser; return; }
    const ok = k === d.self;
    if (ok) n.scores[guesser]++;
    n.data.last = { subject, guesser, q: q.q, a: q.a[d.self], g: q.a[k], ok }; n.data.rounds = [...(n.data.rounds || []), n.data.last];
    n.data.i++; n.data.step = "self"; n.data.self = null;
    if (n.data.i >= n.data.qs.length) n.status = "done"; else n.turn = turnOf(n, n.data.i);
  });
  const title = step === "self" ? (subject === me ? q.q : `${P[subject]?.name} is answering about themselves`) : guesser === me ? q.q.replace(/^My /, `${P[subject]?.name}'s `).replace(/\bI'm\b/g, `${P[subject]?.name} is`).replace(/\bI\b/g, P[subject]?.name).replace(/\bmy\b/g, "their") : `${P[guesser]?.name} is guessing your answer`;
  const last = d.last;
  return (<>
    {last && <Result ok={last.ok}>{last.ok ? "🔮" : "🙈"} {last.guesser === me ? "You" : P[last.guesser]?.name} guessed "{last.g}". {last.subject === me ? "You" : P[last.subject]?.name} said "{last.a}"</Result>}
    <div className="eyebrow">Round {d.i + 1} of {d.qs.length} · {step === "self" ? "Answer about yourself" : "Guess their answer"}</div>
    <h3 className="g-q">{title}</h3>
    {actor === me ? q.a.map((a, k) => <button key={k} className="opt" onClick={() => pick(k)}><span className="k">{LETTERS[k]}</span>{a}</button>)
      : <Watching P={P} who={actor} text={step === "self" ? "is answering secretly…" : "is guessing…"} emoji="🤫" />}
  </>);
}

/* ===== Pick-one games: Would You Rather, This or That, Most Likely To ===== */
function PickGame({ s, me, them, P, mv, item, options, verb, timed }) {
  const d = s.data;
  const first = turnOf(s, d.i), second = other(s, first);
  const actor = d.firstPick === undefined || d.firstPick === null ? first : second;
  const [left, setLeft] = useState(7);
  const pick = (k) => mv((n) => {
    if (n.turn !== me) return;
    if (actor === first) { n.data.firstPick = k; n.turn = second; return; }
    const a = d.firstPick, b = k;
    const match = a === b && a !== -1;
    if (match) { n.scores[me]++; n.scores[them]++; }
    n.data.hist = [...(n.data.hist || []), { i: n.data.qs[n.data.i], first, [first]: a, [second]: b }];
    n.data.i++; n.data.firstPick = null;
    if (n.data.i >= n.data.qs.length) n.status = "done"; else n.turn = turnOf(n, n.data.i);
  });
  useEffect(() => {
    if (!timed || actor !== me) return;
    setLeft(7);
    const t = setInterval(() => setLeft((x) => { if (x <= 1) { clearInterval(t); pick(-1); return 0; } return x - 1; }), 1000);
    return () => clearInterval(t);
  }, [d.i, actor]);
  const opts = options(d);
  const last = d.hist?.[d.hist.length - 1];
  return (<>
    {last && <Result ok={last[me] === last[them] && last[me] !== -1}>{last[me] === last[them] && last[me] !== -1 ? "💞 You matched!" : "👀 Different answers"} · You: {opts.labelOf(last, last[me])} · {P[them]?.name}: {opts.labelOf(last, last[them])}</Result>}
    <div className="row"><div className="eyebrow grow">{d.i + 1} of {d.qs.length}</div>{timed && actor === me && <span className="pill">⏱ {left}s</span>}</div>
    <h3 className="g-q" style={{ textAlign: "center" }}>{item(d)}</h3>
    {actor === me ? (
      <div className="wyr">
        <button className="wyr-o a" onClick={() => pick(0)}>{opts.list[0]}</button>
        <span className="wyr-or">{verb}</span>
        <button className="wyr-o b" onClick={() => pick(1)}>{opts.list[1]}</button>
      </div>
    ) : <Watching P={P} who={actor} text={actor === first ? "is picking first (hidden)…" : "is picking. Will you match?"} emoji="🤔" />}
  </>);
}
export const WYR = (p) => <PickGame {...p} verb="OR" item={() => "Would you rather…"} options={(d) => { const q = WOULD_YOU_RATHER[d.qs[d.i]]; return { list: q, labelOf: (h, v) => v === -1 ? "⏱️" : WOULD_YOU_RATHER[h.i][v] }; }} />;
export const TOT = (p) => <PickGame {...p} verb="OR" timed item={() => "Quick! This or that?"} options={(d) => { const q = THIS_OR_THAT[d.qs[d.i]]; return { list: q, labelOf: (h, v) => v === -1 ? "⏱️" : THIS_OR_THAT[h.i][v] }; }} />;
export const MostLikely = (p) => {
  return <PickGame {...p} verb="vs" item={(d) => MOST_LIKELY[d.qs[d.i]]} options={(d) => {
    // option 0 = the player who started this round, option 1 = the other one
    const first = turnOf(p.s, d.i);
    const nm = (u) => (u === p.me ? "Me 🙋" : `${p.P[u]?.name} 👉`);
    return { list: [nm(first), nm(other(p.s, first))], labelOf: (h, v) => v === -1 ? "⏱️" : [h.first, other(p.s, h.first)][v] === p.me ? "Me" : p.P[p.them]?.name };
  }} />;
};

/* ===== Emoji Decode: alternate puzzles ===== */
export function EmojiDecode({ s, me, them, P, mv }) {
  const d = s.data;
  const q = EMOJI_PUZZLES[d.qs[d.i]];
  const who = turnOf(s, d.i), mine = who === me;
  const [g, setG] = useState("");
  const [hint, setHint] = useState(false);
  useEffect(() => { setG(""); setHint(false); }, [d.i, d.qs[d.i]]);
  const submit = (skip) => mv((n) => {
    const ok = !skip && q.a.some((a) => fuzzy(g, a));
    if (ok) n.scores[me]++;
    if (hint) n.clues[me]--;
    n.data.last = { who: me, e: q.e, a: q.a[0], ok, g: skip ? "skipped" : g }; n.data.rounds = [...(n.data.rounds || []), n.data.last];
    n.data.i++;
    if (n.data.i >= n.data.qs.length) n.status = "done"; else n.turn = turnOf(n, n.data.i);
  });
  const last = d.last;
  return (<>
    <Note s={s} me={me} />
    {last && <Result ok={last.ok}>{last.e} {last.who === me ? "You" : P[last.who]?.name} {last.ok ? "got it!" : `said "${last.g}"`} It was <b>{last.a}</b></Result>}
    <div className="row"><div className="eyebrow grow">{d.i + 1} of {d.qs.length} · {q.k} · {mine ? "Your turn" : `${P[who]?.name}'s turn`}</div>{mine && <span className="tiny muted" style={{ fontWeight: 700 }}>Hints <CluePips n={s.clues[me]} max={2} /></span>}</div>
    <div className="emoji-q">{q.e}</div>
    {mine ? (<>
      {hint && <div className="clue" style={{ marginBottom: 10 }}>💡 Starts with "{q.a[0][0].toUpperCase()}" · {q.a[0].split(" ").length} word{q.a[0].split(" ").length > 1 ? "s" : ""}</div>}
      <input className="field" value={g} onChange={(e) => setG(e.target.value)} placeholder="What is it?" onKeyDown={(e) => e.key === "Enter" && g.trim() && submit()} />
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn plain sm" onClick={() => submit(true)}>Skip</button>
        <button className="btn ghost sm" disabled={hint || s.clues[me] <= 0} onClick={() => setHint(true)}>💡 Hint</button>
        <button className="btn sm grow" disabled={!g.trim()} onClick={() => submit()}>Submit</button>
      </div>
    </>) : <Watching P={P} who={who} text="is decoding…" emoji="🧩" />}
  </>);
}

/* ===== Secret Match: both vote on each item, in turns; only mutual yeses are revealed at the end ===== */
export function SecretMatch({ s, me, them, P, mv }) {
  const d = s.data;
  const item = SECRET_MATCH[d.qs[d.i]];
  const first = turnOf(s, d.i), second = other(s, first);
  const actor = d.firstVote == null ? first : second;
  const vote = (v) => { haptic(15); mv((n) => {
    if (actor === first) { n.data.firstVote = v; n.turn = second; return; }
    n.data.votes[n.data.i] = { [first]: d.firstVote, [second]: v };
    if (d.firstVote && v) { n.scores[me]++; n.scores[them]++; }
    n.data.i++; n.data.firstVote = null;
    if (n.data.i >= n.data.qs.length) n.status = "done"; else n.turn = turnOf(n, n.data.i);
  }); };
  return (<>
    <div className="eyebrow center" style={{ justifyContent: "center" }}>{d.i + 1} of {d.qs.length} · 🔒 Answers stay secret</div>
    <div className="swipe-card" style={{ marginTop: 14 }}>{item}</div>
    {actor === me ? (
      <div className="row" style={{ marginTop: 18, justifyContent: "center", gap: 18 }}>
        <button className="icon-btn" style={{ width: 70, height: 70, fontSize: 30 }} onClick={() => vote(false)} aria-label="No">🙅</button>
        <button className="icon-btn" style={{ width: 70, height: 70, fontSize: 30 }} onClick={() => vote(true)} aria-label="Yes">😍</button>
      </div>
    ) : <Watching P={P} who={actor} text="is deciding…" emoji="🤫" />}
    <p className="center tiny muted" style={{ marginTop: 12, fontWeight: 600 }}>Nobody sees a "no". Only what you BOTH said yes to shows at the end.</p>
  </>);
}

/* ===== Never Have I Ever: one answers secretly, the other guesses ===== */
export function NeverHave({ s, me, them, P, mv }) {
  const d = s.data;
  const st = NEVER_HAVE_I[d.qs[d.i]];
  const answerer = turnOf(s, d.i), guesser = other(s, answerer);
  const actor = d.ans == null ? answerer : guesser;
  const act = (v) => mv((n) => {
    if (actor === answerer) { n.data.ans = v; n.turn = guesser; return; }
    const ok = v === d.ans;
    if (ok) n.scores[guesser]++; else n.scores[answerer]++;
    n.data.last = { answerer, guesser, st, ans: d.ans, ok }; n.data.rounds = [...(n.data.rounds || []), n.data.last];
    n.data.i++; n.data.ans = null;
    if (n.data.i >= n.data.qs.length) n.status = "done"; else n.turn = turnOf(n, n.data.i);
  });
  const last = d.last;
  return (<>
    {last && <Result ok={last.ok}>{last.answerer === me ? "You" : P[last.answerer]?.name} {last.ans ? "HAVE 😳" : "never 😇"}. {last.ok ? `${last.guesser === me ? "You" : P[last.guesser]?.name} guessed right!` : "Wrong guess!"}</Result>}
    <div className="eyebrow">{d.i + 1} of {d.qs.length}</div>
    <div className="tod-card truth" style={{ minHeight: 160, marginTop: 8 }}><p>{st}</p></div>
    {actor === me ? (
      <div className="grid2" style={{ marginTop: 14 }}>
        <button className="choice" onClick={() => act(true)}><span>🙋</span>{actor === answerer ? "I have" : `${P[answerer]?.name} has`}</button>
        <button className="choice" onClick={() => act(false)}><span>😇</span>{actor === answerer ? "I never" : `${P[answerer]?.name} never`}</button>
      </div>
    ) : <Watching P={P} who={actor} text={actor === answerer ? "is answering secretly…" : "is guessing your answer…"} emoji="🤭" />}
  </>);
}

/* ===== Hangman: one sets a word, the other guesses letters live ===== */
const ABC = "abcdefghijklmnopqrstuvwxyz".split("");
export function Hangman({ s, me, them, P, mv }) {
  const d = s.data;
  const guesser = other(s, d.setter);
  const [w, setW] = useState("");
  const [hint, setHint] = useState("");
  const wrong = (d.guessed || []).filter((l) => !d.word?.includes(l)).length;
  const last = d.log?.[d.log.length - 1];
  if (d.phase === "set") {
    if (d.setter !== me) return <>{last && <Result ok={last.ok}>{last.ok ? "🎉" : "💀"} The word was <b>{last.word}</b></Result>}<Watching P={P} who={d.setter} text="is choosing a secret word…" emoji="✍️" /></>;
    const random = () => { const [x, c] = HANGMAN_WORDS[Math.floor(Math.random() * HANGMAN_WORDS.length)]; setW(x); setHint(c); };
    const ok = /^[a-z]{3,14}$/.test(w.trim().toLowerCase());
    return (<>
      {last && <Result ok={last.ok}>{last.ok ? "🎉" : "💀"} The word was <b>{last.word}</b></Result>}
      <div className="eyebrow">Round {d.round} of {d.max} · Pick a word for {P[guesser]?.name}</div>
      <input className="field" style={{ marginTop: 12, fontSize: 20, letterSpacing: ".1em" }} value={w} onChange={(e) => setW(e.target.value.replace(/[^a-zA-Z]/g, ""))} placeholder="secret word" />
      <input className="field" style={{ marginTop: 10 }} value={hint} onChange={(e) => setHint(e.target.value)} placeholder="Category hint (e.g. Food)" />
      <div className="row" style={{ marginTop: 12 }}><button className="btn plain sm" onClick={random}>🎲 Random</button><button className="btn sm grow" disabled={!ok} onClick={() => mv((n) => { n.data.word = w.trim().toLowerCase(); n.data.hint = hint.trim(); n.data.guessed = []; n.data.phase = "guess"; n.turn = guesser; })}>Start</button></div>
    </>);
  }
  const solved = d.word.split("").every((l) => d.guessed.includes(l));
  const guess = (l) => mv((n) => {
    if (n.data.guessed.includes(l)) return;
    n.data.guessed.push(l);
    const wr = n.data.guessed.filter((x) => !n.data.word.includes(x)).length;
    const sol = n.data.word.split("").every((x) => n.data.guessed.includes(x));
    if (sol || wr >= 6) {
      if (sol) n.scores[guesser]++; else n.scores[d.setter]++;
      n.data.log = [...(n.data.log || []), { word: n.data.word, ok: sol, setter: d.setter, guesser, hint: n.data.hint, wrong: wr, guessed: [...n.data.guessed] }];
      n.data.round++;
      if (n.data.round > n.data.max) { n.status = "done"; return; }
      n.data.setter = guesser; n.data.phase = "set"; n.turn = guesser;
    }
  });
  return (<>
    <div className="eyebrow">Round {d.round} of {d.max}{d.hint ? ` · ${d.hint}` : ""}</div>
    <div className="hang-art">{["😀", "🙂", "😐", "😟", "😰", "😱", "💀"][wrong]} <span>{6 - wrong} lives</span></div>
    <div className="hang-word">{d.word.split("").map((l, i) => <span key={i}>{d.guessed.includes(l) ? l : ""}</span>)}</div>
    {guesser === me && !solved ? <div className="hang-keys">{ABC.map((l) => <button key={l} disabled={d.guessed.includes(l)} className={d.guessed.includes(l) ? (d.word.includes(l) ? "hit" : "miss") : ""} onClick={() => guess(l)}>{l}</button>)}</div>
      : <Watching P={P} who={guesser} text="is guessing letters…" emoji="🔤" />}
  </>);
}

/* ===== Dots & Boxes ===== */
const N = 4; // boxes per side
export function DotsBoxes({ s, me, them, P, mv }) {
  const d = s.data;
  const myTurn = s.turn === me;
  const col = (u) => (u === s.starter ? "var(--accent)" : "#F5A524");
  const take = (kind, r, c) => {
    if (!myTurn || d[kind][r][c]) return;
    haptic(12);
    mv((n) => {
      n.data[kind][r][c] = me;
      let made = 0;
      for (let br = 0; br < N; br++) for (let bc = 0; bc < N; bc++) {
        if (n.data.box[br][bc]) continue;
        if (n.data.h[br][bc] && n.data.h[br + 1][bc] && n.data.v[br][bc] && n.data.v[br][bc + 1]) { n.data.box[br][bc] = me; made++; }
      }
      n.scores[me] += made;
      if (n.data.box.flat().every(Boolean)) n.status = "done";
      else if (!made) n.turn = them;
    });
  };
  const S = 64, O = 12, size = N * S + O * 2;
  return (<>
    <div className="row" style={{ marginBottom: 10 }}><span className="pill" style={{ background: "color-mix(in srgb, var(--accent) 18%, transparent)" }}>You</span><span className="pill gold">{P[them]?.name}</span><div className="grow" /><b style={{ fontSize: 14 }}>{myTurn ? "Your move: draw a line" : `${P[them]?.name}'s move…`}</b></div>
    <svg viewBox={`0 0 ${size} ${size}`} className="dots-board">
      {d.box.map((row, r) => row.map((o, c) => o && <rect key={`b${r}${c}`} x={O + c * S + 4} y={O + r * S + 4} width={S - 8} height={S - 8} rx="8" fill={col(o)} opacity=".25" />))}
      {d.box.map((row, r) => row.map((o, c) => o && <text key={`t${r}${c}`} x={O + c * S + S / 2} y={O + r * S + S / 2 + 7} textAnchor="middle" fontSize="20">{o === me ? "💗" : "💛"}</text>))}
      {d.h.map((row, r) => row.map((o, c) => <line key={`h${r}${c}`} x1={O + c * S + 6} y1={O + r * S} x2={O + (c + 1) * S - 6} y2={O + r * S} stroke={o ? col(o) : "var(--line)"} strokeWidth={o ? 6 : 5} strokeLinecap="round" />))}
      {d.v.map((row, r) => row.map((o, c) => <line key={`v${r}${c}`} x1={O + c * S} y1={O + r * S + 6} x2={O + c * S} y2={O + (r + 1) * S - 6} stroke={o ? col(o) : "var(--line)"} strokeWidth={o ? 6 : 5} strokeLinecap="round" />))}
      {d.h.map((row, r) => row.map((o, c) => !o && <rect key={`hh${r}${c}`} x={O + c * S + 8} y={O + r * S - 12} width={S - 16} height={24} fill="transparent" onClick={() => take("h", r, c)} style={{ cursor: myTurn ? "pointer" : "default" }} />))}
      {d.v.map((row, r) => row.map((o, c) => !o && <rect key={`vv${r}${c}`} x={O + c * S - 12} y={O + r * S + 8} width={24} height={S - 16} fill="transparent" onClick={() => take("v", r, c)} style={{ cursor: myTurn ? "pointer" : "default" }} />))}
      {Array.from({ length: N + 1 }, (_, r) => Array.from({ length: N + 1 }, (_, c) => <circle key={`d${r}${c}`} cx={O + c * S} cy={O + r * S} r="6" fill="var(--ink)" />))}
    </svg>
    <p className="center tiny muted" style={{ marginTop: 10, fontWeight: 600 }}>Close a box to claim it and go again.</p>
  </>);
}

/* ===== Sea Battle ===== */
const G = 6;
export function makeFleet(seed) {
  const cells = new Set();
  let x = 0; for (const ch of String(seed)) x = (x * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = () => { x = (x * 1103515245 + 12345) >>> 0; return x / 4294967296; };
  for (const len of [3, 2, 2, 1]) {
    for (let tries = 0; tries < 200; tries++) {
      const hor = rnd() < 0.5, r = Math.floor(rnd() * (hor ? G : G - len + 1)), c = Math.floor(rnd() * (hor ? G - len + 1 : G));
      const ship = Array.from({ length: len }, (_, k) => (hor ? r * G + c + k : (r + k) * G + c));
      if (ship.every((p) => !cells.has(p))) { ship.forEach((p) => cells.add(p)); break; }
    }
  }
  return [...cells];
}
export function SeaBattle({ s, me, them, P, mv }) {
  const d = s.data;
  const myTurn = s.turn === me;
  const fire = (cell) => {
    if (!myTurn || d.shots[me].includes(cell)) return;
    haptic(20);
    mv((n) => {
      n.data.shots[me].push(cell);
      const hit = n.data.fleet[them].includes(cell);
      n.data.last = { by: me, cell, hit }; n.data.rounds = [...(n.data.rounds || []), n.data.last];
      if (hit) { n.scores[me]++; if (n.data.fleet[them].every((c) => n.data.shots[me].includes(c))) { n.status = "done"; } }
      else n.turn = them;
    });
  };
  const grid = (owner, shooter, clickable) => (
    <div className="sea">{Array.from({ length: G * G }, (_, i) => {
      const shot = d.shots[shooter].includes(i), ship = d.fleet[owner].includes(i);
      const show = owner === me ? ship : false;
      return <button key={i} disabled={!clickable || shot} className={"sea-c" + (show ? " ship" : "") + (shot ? (ship ? " hit" : " miss") : "") + (d.last?.cell === i && d.last.by === shooter ? " just" : "")} onClick={() => clickable && fire(i)}>{shot ? (ship ? "💥" : "•") : ""}</button>;
    })}</div>
  );
  return (<>
    <div className="row" style={{ marginBottom: 8 }}><b style={{ fontSize: 14 }}>{myTurn ? "🎯 Your shot: tap their sea" : `${P[them]?.name} is aiming…`}</b><div className="grow" />{d.last && <span className="pill ink">{d.last.by === me ? "You" : P[them]?.name}: {d.last.hit ? "HIT 💥" : "miss"}</span>}</div>
    <div className="eyebrow">{P[them]?.name}'s sea</div>
    {grid(them, me, myTurn)}
    <div className="eyebrow" style={{ marginTop: 14 }}>Your sea (your boats are shaded)</div>
    {grid(me, them, false)}
    <p className="center tiny muted" style={{ marginTop: 10, fontWeight: 600 }}>Hit = shoot again. Sink all 8 boat squares to win.</p>
  </>);
}

/* ===== Rock Paper Scissors: first to 3 ===== */
const RPS = ["🪨", "📄", "✂️"], RPS_N = ["Rock", "Paper", "Scissors"];
export function RockPaper({ s, me, them, P, mv }) {
  const d = s.data;
  const first = turnOf(s, d.round), second = other(s, first);
  const actor = d.first == null ? first : second;
  const go = (k) => { haptic(15); mv((n) => {
    if (actor === first) { n.data.first = k; n.turn = second; return; }
    const a = d.first, b = k;
    const win = a === b ? null : (a - b + 3) % 3 === 1 ? first : second;
    if (win) n.scores[win]++;
    n.data.last = { [first]: a, [second]: b, win }; n.data.rounds = [...(n.data.rounds || []), n.data.last];
    n.data.first = null; n.data.round++;
    if (n.scores[me] >= 3 || n.scores[them] >= 3) n.status = "done"; else n.turn = turnOf(n, n.data.round);
  }); };
  const last = d.last;
  return (<>
    {last && <div className="rps-last"><span>{RPS[last[me]]}<small>You</small></span><b>{last.win == null ? "Tie!" : last.win === me ? "You win the round!" : `${P[them]?.name} wins it`}</b><span>{RPS[last[them]]}<small>{P[them]?.name}</small></span></div>}
    <div className="eyebrow center" style={{ justifyContent: "center" }}>First to 3 wins</div>
    {actor === me ? <div className="grid3" style={{ marginTop: 14 }}>{RPS.map((e, k) => <button key={k} className="choice" onClick={() => go(k)}><span style={{ fontSize: 44 }}>{e}</span>{RPS_N[k]}</button>)}</div>
      : <Watching P={P} who={actor} text={actor === first ? "is choosing (hidden)…" : "is choosing…"} emoji="✊" />}
  </>);
}

/* ===== Memory Match ===== */
export function MemoryMatch({ s, me, them, P, mv }) {
  const d = s.data;
  const myTurn = s.turn === me;
  const [, tick] = useState(0);
  useEffect(() => { if (d.lastAt) { const t = setTimeout(() => tick((x) => x + 1), 1500); return () => clearTimeout(t); } }, [d.lastAt]);
  const showingLast = d.lastAt && Date.now() - d.lastAt < 1400 ? d.last : [];
  const flip = (i) => {
    if (!myTurn || d.matched[i] || d.open.includes(i) || showingLast.length) return;
    haptic(10);
    mv((n) => {
      n.data.open.push(i);
      if (n.data.open.length === 2) {
        const [a, b] = n.data.open;
        if (n.data.cards[a] === n.data.cards[b]) { n.data.matched[a] = me; n.data.matched[b] = me; n.scores[me]++; if (Object.keys(n.data.matched).length === n.data.cards.length) n.status = "done"; }
        else { n.turn = them; n.data.last = [a, b]; n.data.lastAt = Date.now(); }
        n.data.open = [];
      }
    });
  };
  return (<>
    <div className="row" style={{ marginBottom: 10 }}><b style={{ fontSize: 14 }}>{myTurn ? "Your turn: flip two cards" : `${P[them]?.name} is flipping…`}</b></div>
    <div className="memory">{d.cards.map((c, i) => {
      const up = d.matched[i] || d.open.includes(i) || showingLast.includes(i);
      return <button key={i} className={"mem-c" + (up ? " up" : "") + (d.matched[i] ? (d.matched[i] === me ? " mine" : " theirs") : "")} onClick={() => flip(i)}><span className="front">{c}</span><span className="back">♥</span></button>;
    })}</div>
    <p className="center tiny muted" style={{ marginTop: 10, fontWeight: 600 }}>Find a pair to score and go again.</p>
  </>);
}
export const initMemory = (id) => shuffle([...MEMORY_EMOJIS.slice(0, 8), ...MEMORY_EMOJIS.slice(0, 8)], id);
export const emptyDots = () => ({ h: Array.from({ length: N + 1 }, () => Array(N).fill(null)), v: Array.from({ length: N }, () => Array(N + 1).fill(null)), box: Array.from({ length: N }, () => Array(N).fill(null)) });
export { pickN };
