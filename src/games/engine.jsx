import React from "react";
import { store, uid as newId } from "../lib/store";
import { toast } from "../ui";
import { myNameForPartner, N, earn, markActive } from "../lib/love";

export const clone = (o) => JSON.parse(JSON.stringify(o));
export const shuffle = (arr, seed) => {
  const a = [...arr];
  let s = 0; for (const c of String(seed)) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  for (let i = a.length - 1; i > 0; i--) { s = (s * 1103515245 + 12345) >>> 0; const j = s % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
export const pickN = (len, n, seed) => shuffle([...Array(len).keys()], seed).slice(0, n);
export const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, "").replace(/\b(the|a|an)\b/g, "").replace(/\s+/g, " ").trim();
export function fuzzy(a, b) {
  a = norm(a); b = norm(b);
  if (!a || !b) return false;
  if (a === b || a.includes(b) || b.includes(a)) return true;
  // Levenshtein ≤ 2 for short answers
  const m = a.length, n = b.length;
  if (Math.abs(m - n) > 2) return false;
  const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]);
  for (let j = 1; j <= n; j++) d[0][j] = j;
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[m][n] <= (Math.max(m, n) > 6 ? 2 : 1);
}
export const other = (s, uid) => s.players.find((p) => p !== uid);

export function newSession(def, me, partner, opts = {}) {
  const id = "g" + newId();
  return {
    id, type: def.k, status: "invite", invitedBy: me, invitedAt: Date.now(), players: [me, partner], starter: me,
    scores: { [me]: 0, [partner]: 0 }, clues: { [me]: def.clues ?? 3, [partner]: def.clues ?? 3 },
    ts: Date.now(), ...def.init(me, partner, id, opts), turn: partner,
  };
}

export function finalize(s) {
  if (s.status !== "done") return s;
  const [a, b] = s.players;
  s.winner = s.scores[a] === s.scores[b] ? "tie" : s.scores[a] > s.scores[b] ? a : b;
  s.endedAt = Date.now();
  s.turn = null;
  return s;
}

/** Is this player looking at this game right now? */
export function inGame(uid, gameId) {
  const p = store.docs.presence?.[uid];
  return !!p && p.game === gameId && Date.now() - (p.t || 0) < 25000;
}

/** Create a game and alert the partner to come online. */
export async function inviteGame(def, me, partner, opts) {
  const s = newSession(def, me, partner, opts);
  await store.put("games", s.id, s, { ifVersion: 0, notify: { ...N(`🎮 ${myNameForPartner()} wants to play ${def.n}!`, "Come online now 👀 They're waiting in the game.", `/#play/${s.id}`), sticky: true, vibrate: [200, 100, 200, 100, 400] } });
  markActive();
  return s.id;
}
export async function realert(s, def) {
  await store.notify({ ...N(`🔔 ${myNameForPartner()} is still waiting`, `Come play ${def.n} now!`, `/#play/${s.id}`), sticky: true, vibrate: [200, 100, 200, 100, 400] });
}
export async function acceptGame(s) {
  const def = DEFS_REF.current[s.type];
  await move(s, (n) => { n.status = "active"; n.turn = n.starter; n.startedAt = Date.now(); }, DEFS_REF.current);
}
export const DEFS_REF = { current: {} };

/** End (or cancel) a game so it disappears from banners and the "Live now" list. */
export async function endGame(s) {
  const def = DEFS_REF.current[s.type] || {};
  const wasLive = s.status === "active";
  await store.put("games", s.id, { status: "ended", endedBy: store.session.uid, endedAt: Date.now(), turn: null }, {
    merge: true,
    notify: { ...N(`🛑 ${myNameForPartner()} ended ${def.n || "the game"}`, wasLive ? "You can start a new one anytime 🎮" : "The invite was cancelled", "/#play"), feed: wasLive },
  });
}

/** Apply a move. mutate(next) edits the session clone. */
export async function move(s, mutate, defs) {
  const me = store.session.uid;
  const next = clone(s);
  mutate(next);
  finalize(next);
  const def = defs[s.type];
  const them = other(s, me);
  const here = inGame(them, s.id);
  let notify;
  if (next.status === "done" && s.status !== "done") {
    notify = N(next.winner === "tie" ? `🤝 ${def.n}: it's a tie!` : next.winner === me ? `👑 ${myNameForPartner()} won ${def.n}` : `👑 You won ${def.n}!`, next.winner === me ? "Demand a rematch 😤" : next.winner === "tie" ? "Rematch to settle it?" : "All hail the champ 👑", "/#play");
  } else if (s.status === "invite" && next.status === "active") {
    notify = N(`✅ ${myNameForPartner()} joined ${def.n}`, "The game has started. Your move!", `/#play/${s.id}`);
  } else if (!here && next.turn && next.turn !== me && next.turn !== s.turn) {
    notify = N(`🎯 Your turn in ${def.n}`, `${myNameForPartner()} just played. Your move!`, `/#play/${s.id}`);
  }
  try {
    await store.put("games", s.id, next, { ifVersion: s.v || 0, notify });
  } catch (e) {
    if (e.status === 409) toast("They just made a move, try again", "🔄");
    else toast(e.message, "😕");
  }
}

export function awardGame(s, me) {
  if (s.status !== "done") return;
  const amt = s.winner === me ? 30 : s.winner === "tie" ? 20 : 15;
  earn(`game_${s.id}_${me}`, amt, s.winner === me ? "You won! 👑" : "Good game");
}

export function WaitCard({ emoji = "⏳", title, text }) {
  return (
    <div className="card center" style={{ padding: "34px 20px", marginTop: 14 }}>
      <div style={{ fontSize: 54, animation: "floaty 3s ease-in-out infinite" }}>{emoji}</div>
      <h3 className="display" style={{ fontSize: 20, marginTop: 10 }}>{title}</h3>
      {text && <p className="muted" style={{ fontWeight: 600, marginTop: 6 }}>{text}</p>}
    </div>
  );
}
export function CluePips({ n, max = 3 }) {
  return <span className="clue-pips">{Array.from({ length: max }, (_, i) => <i key={i} className={i < n ? "" : "used"} />)}</span>;
}
