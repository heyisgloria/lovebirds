// Game catalogue: every game is live and strictly turn by turn.
import { TRIVIA, KNOW_ME, WOULD_YOU_RATHER, THIS_OR_THAT, TRUTHS, DARES, SECRET_MATCH, EMOJI_PUZZLES, MOST_LIKELY, NEVER_HAVE_I, HANGMAN_WORDS } from "../data/content";
import { pickN, fuzzy, other } from "./engine";
import { QuizMaster, TwoTruths, DrawGuess, HeartsRow, TruthDare, winLine, DEMO_DRAW } from "./classic";
import { TriviaDuel, KnowMe, WYR, TOT, MostLikely, EmojiDecode, SecretMatch, NeverHave, Hangman, DotsBoxes, SeaBattle, RockPaper, MemoryMatch, makeFleet, initMemory, emptyDots, swapQuestion, turnOf } from "./live";

const R = (a) => a[Math.floor(Math.random() * a.length)];

export const GAME_DEFS = [
  { k: "quiz", n: "Quiz Master", e: "🎤", d: "Your trivia night: ask, give clues, crown a winner", bg: "linear-gradient(150deg,#FFD1DB,#FFB0C0)", tag: "Classic", comp: QuizMaster, clues: 3,
    init: (me) => ({ turn: me, data: { phase: "ask", asker: me, round: 1, max: 6, shown: 0, log: [] } }),
    // Leaving the app while answering forfeits that question.
    leave: (n, me) => { const d = n.data; if (d.phase !== "answer" || other(n, d.asker) !== me) return false; d.log.push({ q: d.q.text, a: d.q.answer, g: "left the app 🚫", ok: false, who: me }); d.round++; if (d.round > d.max) { n.status = "done"; return true; } d.asker = me; d.phase = "ask"; d.q = null; n.turn = me; return true; } },
  { k: "trivia", n: "Trivia Duel", e: "🧠", d: "10 questions, take turns, 50/50 lifelines", bg: "linear-gradient(150deg,#D7E6FF,#B4CCFF)", comp: TriviaDuel, clues: 2,
    init: (me, p, id) => ({ turn: me, data: { qs: pickN(TRIVIA.length, 10, id), i: 0, cut: {} } }),
    leave: (n, me) => { swapQuestion(n, TRIVIA.length); if (n.data.cut) delete n.data.cut[n.data.i]; return true; } },
  { k: "knowme", n: "Who Knows Who", e: "🔮", d: "One answers, the other guesses", bg: "linear-gradient(150deg,#E6DAFF,#CDB8FF)", comp: KnowMe,
    init: (me, p, id) => ({ turn: me, data: { qs: pickN(KNOW_ME.length, 8, id), i: 0, step: "self", self: null } }) },
  { k: "wyr", n: "Would You Rather", e: "🤔", d: "Take turns picking. How in sync are you?", bg: "linear-gradient(150deg,#FFE7B8,#FFD27A)", comp: WYR, coop: true,
    init: (me, p, id) => ({ turn: me, data: { qs: pickN(WOULD_YOU_RATHER.length, 10, id), i: 0, firstPick: null, hist: [] } }) },
  { k: "tot", n: "This or That", e: "⚡", d: "Rapid fire, 7 seconds a pick", bg: "linear-gradient(150deg,#C9F1E2,#9FE3C8)", comp: TOT, coop: true,
    init: (me, p, id) => ({ turn: me, data: { qs: pickN(THIS_OR_THAT.length, 10, id), i: 0, firstPick: null, hist: [] } }) },
  { k: "likely", n: "Most Likely To", e: "👉", d: "Who's more likely? See if you agree", bg: "linear-gradient(150deg,#FFE0EC,#FFC4D8)", tag: "New", comp: MostLikely, coop: true,
    init: (me, p, id) => ({ turn: me, data: { qs: pickN(MOST_LIKELY.length, 10, id), i: 0, firstPick: null, hist: [] } }) },
  { k: "never", n: "Never Have I Ever", e: "🙊", d: "One confesses, the other guesses", bg: "linear-gradient(150deg,#DCEBFF,#C2D8FF)", tag: "New", comp: NeverHave,
    init: (me, p, id) => ({ turn: me, data: { qs: pickN(NEVER_HAVE_I.length, 10, id), i: 0, ans: null } }) },
  { k: "ttl", n: "Two Truths & a Lie", e: "🤥", d: "Can you fool your own partner?", bg: "linear-gradient(150deg,#FFDCC8,#FFBE9C)", comp: TwoTruths,
    init: (me) => ({ turn: me, data: { phase: "write", writer: me, round: 1, max: 4, log: [] } }) },
  { k: "draw", n: "Draw & Guess", e: "🎨", d: "Doodle it, they guess it", bg: "linear-gradient(150deg,#FFF0B3,#FFE070)", comp: DrawGuess,
    init: (me) => ({ turn: me, data: { phase: "draw", drawer: me, round: 1, max: 4, log: [] } }) },
  { k: "hangman", n: "Hangman", e: "🔤", d: "Set a secret word, they guess letters", bg: "linear-gradient(150deg,#E9F5D8,#CDEAB0)", tag: "New", comp: Hangman,
    init: (me) => ({ turn: me, data: { phase: "set", setter: me, round: 1, max: 4, guessed: [], log: [] } }) },
  { k: "emoji", n: "Emoji Decode", e: "🧩", d: "Movies & songs in emojis, take turns", bg: "linear-gradient(150deg,#D4F2FF,#A8E2FF)", comp: EmojiDecode, clues: 2,
    init: (me, p, id) => ({ turn: me, data: { qs: pickN(EMOJI_PUZZLES.length, 8, id), i: 0 } }),
    leave: (n) => { swapQuestion(n, EMOJI_PUZZLES.length); return true; } },
  { k: "row", n: "Hearts in a Row", e: "💞", d: "Get 4 hearts in a row first", bg: "linear-gradient(150deg,#FFD6E0,#FFC2A8)", comp: HeartsRow,
    init: (me) => ({ turn: me, data: { board: Array(42).fill(null), last: -1 } }) },
  { k: "dots", n: "Dots & Boxes", e: "🔲", d: "Draw lines, close boxes, steal the board", bg: "linear-gradient(150deg,#FFE9D6,#FFD3AE)", tag: "New", comp: DotsBoxes,
    init: (me) => ({ turn: me, data: emptyDots() }) },
  { k: "sea", n: "Sea Battle", e: "🚢", d: "Find and sink their hidden boats", bg: "linear-gradient(150deg,#CFE8FF,#9CCBFF)", tag: "New", comp: SeaBattle,
    init: (me, p, id) => ({ turn: me, data: { fleet: { [me]: makeFleet(id + me), [p]: makeFleet(id + p) }, shots: { [me]: [], [p]: [] } } }) },
  { k: "memory", n: "Memory Match", e: "🃏", d: "Flip cards, find pairs, take turns", bg: "linear-gradient(150deg,#F3E1FF,#E0C2FF)", tag: "New", comp: MemoryMatch,
    init: (me, p, id) => ({ turn: me, data: { cards: initMemory(id), open: [], matched: {}, last: [], lastAt: 0 } }) },
  { k: "rps", n: "Rock Paper Scissors", e: "✊", d: "First to 3 wins. No peeking", bg: "linear-gradient(150deg,#E8E8F0,#D3D3E2)", tag: "New", comp: RockPaper,
    init: (me) => ({ turn: me, data: { round: 0, first: null } }) },
  { k: "tod", n: "Truth or Dare", e: "😈", d: "Pick your spice level", bg: "linear-gradient(150deg,#FFC9C9,#FF9E9E)", tag: "🌶️", comp: TruthDare, needsLevel: true,
    init: (me, p, id, o) => ({ turn: me, data: { phase: "choose", player: me, round: 1, max: 6, level: o.level ?? 1, log: [] } }) },
  { k: "match", n: "Secret Match", e: "🤫", d: "Only mutual yeses get revealed", bg: "linear-gradient(150deg,#3A1F28,#6B2A3D)", tag: "18+", dark: true, comp: SecretMatch, coop: true,
    init: (me, p, id) => ({ turn: me, data: { qs: pickN(SECRET_MATCH.length, 16, id), i: 0, votes: {}, firstVote: null } }) },
];
export const DEFS = Object.fromEntries(GAME_DEFS.map((g) => [g.k, g]));

/* ===== Demo partner (preview only) ===== */
export function botMove(s, bot) {
  const d = s.data;
  const me = other(s, bot);
  if (s.turn !== bot) return null;
  const adv = (len) => { d.i++; if (d.i >= len) s.status = "done"; else s.turn = turnOf(s, d.i); };
  switch (s.type) {
    case "quiz":
      if (d.phase === "ask") { const t = R(TRIVIA); d.q = { text: t.q, answer: t.a[t.c], clues: [t.hint, `Starts with "${t.a[t.c][0]}"`] }; d.phase = "answer"; d.shown = 0; s.turn = me; return s; }
      if (d.phase === "answer") { const ok = Math.random() < 0.6; d.guess = ok ? d.q.answer : R(["no idea 😭", "pizza?", "2009", "Paris"]); d.phase = "judge"; s.turn = d.asker; return s; }
      if (d.phase === "judge") { const ok = fuzzy(d.guess, d.q.answer); const ans = other(s, bot); if (ok) s.scores[ans]++; d.log.push({ q: d.q.text, a: d.q.answer, g: d.guess, ok, who: ans }); d.round++; if (d.round > d.max) { s.status = "done"; return s; } d.asker = ans; d.phase = "ask"; d.q = null; s.turn = ans; return s; }
      return null;
    case "trivia": { const q = TRIVIA[d.qs[d.i]]; const c = Math.random() < 0.6 ? q.c : Math.floor(Math.random() * 4); const ok = c === q.c; if (ok) s.scores[bot]++; d.last = { who: bot, q: q.q, a: q.a[q.c], ok, pick: q.a[c] }; d.rounds = [...(d.rounds || []), d.last]; adv(d.qs.length); return s; }
    case "knowme": {
      if (d.step === "self") { d.self = Math.floor(Math.random() * 4); d.step = "guess"; s.turn = me; return s; }
      const g = Math.random() < 0.5 ? d.self : Math.floor(Math.random() * 4); const ok = g === d.self; const subject = turnOf(s, d.i); if (ok) s.scores[bot]++;
      const q = KNOW_ME[d.qs[d.i]]; d.last = { subject, guesser: bot, q: q.q, a: q.a[d.self], g: q.a[g], ok }; d.rounds = [...(d.rounds || []), d.last]; d.step = "self"; d.self = null; adv(d.qs.length); return s;
    }
    case "wyr": case "tot": case "likely": {
      const first = turnOf(s, d.i);
      if (first === bot && d.firstPick == null) { d.firstPick = Math.floor(Math.random() * 2); s.turn = me; return s; }
      const b = Math.random() < 0.65 ? d.firstPick : Math.floor(Math.random() * 2);
      if (b === d.firstPick && b !== -1) { s.scores[me]++; s.scores[bot]++; }
      d.hist = [...(d.hist || []), { i: d.qs[d.i], first, [first]: d.firstPick, [bot]: b }]; d.firstPick = null; adv(d.qs.length); return s;
    }
    case "never": {
      const answerer = turnOf(s, d.i);
      if (answerer === bot && d.ans == null) { d.ans = Math.random() < 0.5; s.turn = me; return s; }
      const g = Math.random() < 0.5; const ok = g === d.ans; if (ok) s.scores[bot]++; else s.scores[answerer]++;
      d.last = { answerer, guesser: bot, st: NEVER_HAVE_I[d.qs[d.i]], ans: d.ans, ok }; d.rounds = [...(d.rounds || []), d.last]; d.ans = null; adv(d.qs.length); return s;
    }
    case "emoji": { const q = EMOJI_PUZZLES[d.qs[d.i]]; const ok = Math.random() < 0.55; if (ok) s.scores[bot]++; d.last = { who: bot, e: q.e, a: q.a[0], ok, g: ok ? q.a[0] : "no clue 😂" }; d.rounds = [...(d.rounds || []), d.last]; adv(d.qs.length); return s; }
    case "match": {
      const first = turnOf(s, d.i);
      if (first === bot && d.firstVote == null) { d.firstVote = Math.random() < 0.6; s.turn = me; return s; }
      const v = Math.random() < 0.6; d.votes[d.i] = { [first]: d.firstVote, [bot]: v }; if (d.firstVote && v) { s.scores[me]++; s.scores[bot]++; } d.firstVote = null; adv(d.qs.length); return s;
    }
    case "ttl":
      if (d.phase === "write") { d.st = R([["I've been to 5 countries", "I can't swim", "I cried at Up"], ["I hate pineapple on pizza", "I once met a celebrity", "I've never broken a bone"]]); d.lie = Math.floor(Math.random() * 3); d.phase = "guess"; s.turn = me; return s; }
      if (d.phase === "guess") { const k = Math.random() < 0.45 ? d.lie : Math.floor(Math.random() * 3); const ok = k === d.lie; if (ok) s.scores[bot]++; else s.scores[d.writer]++; d.log.push({ ok, g: bot, w: d.writer, lie: d.st[d.lie], st: d.st, pick: d.st[k] }); d.round++; if (d.round > d.max) { s.status = "done"; return s; } d.writer = bot; d.phase = "write"; s.turn = bot; return s; }
      return null;
    case "draw":
      if (d.phase === "draw") { d.word = R(["heart", "sun", "cat", "house"]); d.img = DEMO_DRAW[d.word]; d.tries = 0; d.phase = "guess"; s.turn = me; return s; }
      if (d.phase === "guess") { const ok = Math.random() < 0.7; d.tries = ok ? 1 : 3; if (ok) { s.scores[bot] += 2; s.scores[d.drawer] += 1; } d.log.push({ ok, g: bot, w: d.word, img: d.img, drawer: d.drawer, tries: d.tries }); d.round++; if (d.round > d.max) { s.status = "done"; return s; } d.drawer = bot; d.phase = "draw"; s.turn = bot; d.img = null; return s; }
      return null;
    case "hangman":
      if (d.phase === "set") { const [w, c] = R(HANGMAN_WORDS); d.word = w; d.hint = c; d.guessed = []; d.phase = "guess"; s.turn = me; return s; }
      if (d.phase === "guess") {
        const pool = "etaoinshrdlucmfwypvbgkqjxz".split("").filter((l) => !d.guessed.includes(l));
        const l = Math.random() < 0.5 ? (d.word.split("").find((x) => !d.guessed.includes(x)) || pool[0]) : pool[0];
        d.guessed.push(l);
        const wr = d.guessed.filter((x) => !d.word.includes(x)).length, sol = d.word.split("").every((x) => d.guessed.includes(x));
        if (sol || wr >= 6) { if (sol) s.scores[bot]++; else s.scores[d.setter]++; d.log = [...(d.log || []), { word: d.word, ok: sol, setter: d.setter, guesser: bot, hint: d.hint, wrong: wr, guessed: [...d.guessed] }]; d.round++; if (d.round > d.max) { s.status = "done"; return s; } d.setter = bot; d.phase = "set"; s.turn = bot; }
        return s;
      }
      return null;
    case "row": {
      const cols = [3, 2, 4, 1, 5, 0, 6].filter((c) => !d.board[c]);
      const tryCol = (c, u) => { let y = 5; while (y >= 0 && d.board[y * 7 + c]) y--; if (y < 0) return false; const b = [...d.board]; b[y * 7 + c] = u; return winLine(b) ? y : false; };
      const col = cols.find((c) => tryCol(c, bot) !== false) ?? cols.find((c) => tryCol(c, me) !== false) ?? R(cols);
      let y = 5; while (y >= 0 && d.board[y * 7 + col]) y--;
      d.board[y * 7 + col] = bot; d.last = y * 7 + col;
      if (winLine(d.board)) { s.scores[bot] = 1; s.status = "done"; } else if (d.board.every(Boolean)) s.status = "done"; else s.turn = me;
      return s;
    }
    case "dots": {
      const free = [];
      d.h.forEach((row, r) => row.forEach((o, c) => !o && free.push(["h", r, c])));
      d.v.forEach((row, r) => row.forEach((o, c) => !o && free.push(["v", r, c])));
      const [k, r, c] = R(free); d[k][r][c] = bot; let made = 0;
      for (let br = 0; br < 4; br++) for (let bc = 0; bc < 4; bc++) if (!d.box[br][bc] && d.h[br][bc] && d.h[br + 1][bc] && d.v[br][bc] && d.v[br][bc + 1]) { d.box[br][bc] = bot; made++; }
      s.scores[bot] += made; if (d.box.flat().every(Boolean)) s.status = "done"; else if (!made) s.turn = me; return s;
    }
    case "sea": {
      const free = Array.from({ length: 36 }, (_, i) => i).filter((i) => !d.shots[bot].includes(i));
      const cell = R(free); d.shots[bot].push(cell); const hit = d.fleet[me].includes(cell); d.last = { by: bot, cell, hit }; d.rounds = [...(d.rounds || []), d.last];
      if (hit) { s.scores[bot]++; if (d.fleet[me].every((c) => d.shots[bot].includes(c))) s.status = "done"; } else s.turn = me; return s;
    }
    case "memory": {
      const hidden = d.cards.map((_, i) => i).filter((i) => !d.matched[i]);
      const a = R(hidden); const b = R(hidden.filter((x) => x !== a));
      if (d.cards[a] === d.cards[b]) { d.matched[a] = bot; d.matched[b] = bot; s.scores[bot]++; if (Object.keys(d.matched).length === d.cards.length) s.status = "done"; }
      else { s.turn = me; d.last = [a, b]; d.lastAt = Date.now(); }
      return s;
    }
    case "rps": {
      const first = turnOf(s, d.round);
      if (first === bot && d.first == null) { d.first = Math.floor(Math.random() * 3); s.turn = me; return s; }
      const a = d.first, b = Math.floor(Math.random() * 3); const win = a === b ? null : (a - b + 3) % 3 === 1 ? first : bot;
      if (win) s.scores[win]++; d.last = { [first]: a, [bot]: b, win }; d.rounds = [...(d.rounds || []), d.last]; d.first = null; d.round++;
      if (s.scores[me] >= 3 || s.scores[bot] >= 3) s.status = "done"; else s.turn = turnOf(s, d.round); return s;
    }
    case "tod":
      if (d.phase === "choose") { const kind = R(["truth", "dare"]); const pool = (kind === "truth" ? TRUTHS : DARES).filter(([l]) => l <= d.level); d.card = { kind, text: R(pool)[1] }; d.phase = "respond"; return s; }
      if (d.phase === "respond") { d.resp = d.card.kind === "truth" ? R(["Okay fine… it was you, it's always been you 🙈", "Honestly? The way you laugh."]) : "✅ Done, check the chat 😏"; d.phase = "rate"; s.turn = me; return s; }
      if (d.phase === "rate") { const h = 2 + Math.floor(Math.random() * 2); s.scores[d.player] += h; d.log.push({ who: d.player, card: d.card.text, resp: d.resp, hearts: h }); d.round++; if (d.round > d.max) { s.status = "done"; return s; } d.player = bot; d.phase = "choose"; s.turn = bot; return s; }
      return null;
  }
  return null;
}
