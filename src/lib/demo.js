// Preview-only: a simulated partner so the artifact feels alive. Never used in the real app.
import { store, todayKey, sundayKey, uid } from "./store";
import { SWEET_REPLIES, MOODS } from "../data/content";
import { questionFor } from "../screens/Home";
import { botMove } from "../games/games";
import { finalize } from "../games/engine";
import { DEMO_PHOTOS } from "../data/demoPhotos";
import { STATS } from "../Baby";

const NICKS = ["baby", "babe", "my love", "sweetheart", "honey", "my king", "my queen", "bae", "darling", "sugar"];
let installed = false;

export function installDemo() {
  if (installed) return;
  installed = true;
  const check = () => {
    const s = store.session;
    if (s && s.users?.[1] && !store.docs.profiles?.[s.users[1]] && store.docs.profiles?.[s.uid]?.name) {
      setTimeout(() => store.demoPartnerJoin(seed), 2200);
      return true;
    }
  };
  if (!check()) { const unsub = store.subscribe(() => { if (check()) unsub(); }); }
  store.registerBot(bot);
}

function seed(st, bf, me) {
  const my = st.docs.profiles[me];
  const name = my.calls && !NICKS.includes(my.calls.toLowerCase()) ? my.calls : "Chakia";
  const now = Date.now();
  const H = 3600e3;
  const put = (col, id, doc) => st.apply({ ...doc, id, col, updatedAt: doc.ts || now, by: doc.by || bf });
  put("profiles", bf, { uid: bf, name, calls: "Baby", crown: "King", color: "#3E86D6", emoji: "🦊", tz: "America/New_York", status: "💼 At work", joinedAt: now - 9 * 86400e3, theme: "auto", readAt: now });
  st.apply({ ...my, joinedAt: now - 9 * 86400e3, col: "profiles", id: me, updatedAt: now });
  // stories: today + archive
  const caps = ["Morning coffee hits different when I'm thinking of you ☕", "Lunch break view 🌆", "The sunset said hi, so I'm saying hi 🌅"];
  DEMO_PHOTOS.forEach((src, i) => put("posts", "p" + i, { media: src, caption: caps[i] || "", ts: i < 3 ? now - (5 - i) * H : now - (2 + i) * 86400e3, by: i % 4 === 3 ? me : bf, reactions: i === 1 ? { [me]: "😍" } : {} }));
  // chat
  const msgs = [
    [bf, "Good morning beautiful ☀️ did you sleep okay?", 14],
    [me, "I did! dreamt about you 🙈", 13.8],
    [bf, "stop it 😭 what happened in the dream", 13.7],
    [me, "secret 🤭 you'll have to earn it", 13.5],
    [bf, "🥺", 13.4, "sticker"],
    [bf, "Okay I'm heading into work. Text me when you're on your break 💕", 6],
  ];
  msgs.forEach(([by, text, h, type], i) => put("messages", "m" + i, { by, ts: now - h * H, ...(type ? { type, sticker: text } : { type: "text", text }) }));
  put("messages", "m9", { by: bf, ts: now - 5.5 * H, type: "word", text: "MISS YOU" });
  // daily q — he answered, locked for her
  const day = todayKey();
  put("answers", `${day}_${bf}`, { day, q: questionFor(day).q, text: "Honestly? The way you laugh at your own jokes before you finish them. I could listen to that all day.", ts: now - 3 * H });
  const y = todayKey(new Date(now - 86400e3));
  put("answers", `${y}_${bf}`, { day: y, q: questionFor(y).q, text: "Being able to just sit next to you and do nothing 🥹", ts: now - 26 * H });
  put("answers", `${y}_${me}`, { by: me, day: y, q: questionFor(y).q, text: "Cooking together on a Sunday with music on 🎶", ts: now - 25 * H });
  put("moods", `${day}_${bf}`, { day, k: "miss", ts: now - 2 * H });
  for (let i = 1; i < 30; i++) {
    const d = todayKey(new Date(now - i * 86400e3));
    put("moods", `${d}_${bf}`, { day: d, k: MOODS[(i * 3) % MOODS.length].k, ts: now - i * 86400e3 });
    if (i % 3) put("moods", `${d}_${me}`, { by: me, day: d, k: MOODS[(i * 5) % MOODS.length].k, ts: now - i * 86400e3 });
  }
  // streak + coins
  for (let i = 0; i < 9; i++) { const d = todayKey(new Date(now - i * 86400e3)); put("act", `${d}_${bf}`, { day: d, ts: now - i * 86400e3 }); if (i) put("act", `${d}_${me}`, { by: me, day: d, ts: now - i * 86400e3 }); }
  [["welcome", 120, "Welcome to Lovebirds 🎁"], ["c1", 30, "You won! 👑"], ["c2", 15, "Good game"], ["c3", 25, "Wrote a Sunday letter"]].forEach(([id, amt, why]) => put("coins", id, { amt, why, ts: now - 2 * 86400e3 }));
  put("taps", "t1", { ts: now - 1.5 * H });
  put("taps", "t2", { ts: now - 1.4 * H });
  // letters
  const last = todayKey(new Date(new Date(sundayKey()).getTime() - 7 * 86400e3));
  put("letters", `${last}_${bf}`, { week: last, ts: now - 6 * 86400e3, text: `My Baby,\n\nThis was our first full week apart and I won't lie, it was harder than I expected. I keep turning to tell you things, the funny guy at the train station, the new place that does suya almost as good as the spot we love, and then I remember you're not next to me.\n\nBut here's what I noticed. Every morning when I see your little POV photos, my whole day changes. I've started looking forward to them like they're the best part of my day. Because they are.\n\nI'm proud of you for how hard you've been working. I see it, even from here. Please drink water and sleep before 2am (I know you won't).\n\nCounting down until I can hold your hand for real.\n\nAll of me,\n${name}` });
  put("letters", `${last}_${me}`, { by: me, week: last, ts: now - 6.2 * 86400e3, text: "Hi my love,\n\nI didn't think I'd cry writing this but here we are…\n\n(the rest of the letter you wrote last week)" });
  if (new Date().getDay() === 0 || true) put("letters", `${sundayKey()}_${bf}`, { week: sundayKey(), ts: now - 4 * H, text: `Hey you,\n\nAnother week down, one week closer. Did you know you've posted 14 photos this week? I've looked at every single one more times than I'll admit.\n\nI've been thinking about our future a lot. The little apartment, the plants you'll definitely forget to water, the Sunday mornings where neither of us has to leave. It feels so real when I picture it.\n\nThank you for loving me loudly, even across all these miles.\n\nForever your favourite,\n${name}` });
  // open when + capsule + songs + bucket
  put("openwhen", "ow1", { topic: "Open when you miss me", text: `Close your eyes. Imagine my arms around you, chin on your head, swaying a little because I can never stand still.\n\nThat's where you are. That's where you'll always be.\n\nNow go look at our countdown, it's smaller than yesterday. 💙`, ts: now - 4 * 86400e3 });
  put("openwhen", "ow2", { topic: "Open when you can't sleep", text: "Count the things we'll do on our first day back together instead of sheep. I'll start: 1. Hug for 5 whole minutes…", ts: now - 4 * 86400e3 });
  const cap = new Date(now + 41 * 86400e3);
  put("capsules", "cap1", { title: "Read on our anniversary", unlock: todayKey(cap), text: "…", ts: now - 3 * 86400e3 });
  put("songs", "s1", { title: "Adorn", artist: "Miguel", why: "This one's yours, always", day: todayKey(new Date(now - 86400e3)), ts: now - 86400e3 });
  put("songs", "s2", { by: me, title: "Location", artist: "Khalid", why: "send me your location 😭", day: todayKey(new Date(now - 2 * 86400e3)), ts: now - 2 * 86400e3 });
  [["Watch the sunset in Santorini", "🌅"], ["Cook jollof together from scratch", "🍝"], ["Get matching rings", "💍"], ["Road trip with no plan", "✈️"]].forEach(([text, emoji], i) => put("bucket", "b" + i, { text, emoji, ts: now - i * H, done: i === 2 ? false : false, by: i % 2 ? me : bf }));
  put("meta", "main", { visit: todayKey(new Date(now + 23 * 86400e3)), visitLabel: "Christmas together 🎄", ts: now });
  // games: one finished (he won), one waiting on her
  const g1 = "gdemo1";
  put("games", g1, { type: "trivia", status: "done", players: [bf, me], starter: bf, scores: { [bf]: 6, [me]: 5 }, clues: { [bf]: 0, [me]: 1 }, winner: bf, endedAt: now - 20 * H, ts: now - 21 * H, data: { qs: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], i: 10, cut: {} }, v: 9 });
  const board = Array(42).fill(null); board[38] = bf; board[39] = me; board[31] = bf;
  put("games", "gdemo2", { type: "row", status: "invite", invitedBy: bf, invitedAt: now - 60e3, players: [bf, me], starter: bf, scores: { [bf]: 0, [me]: 0 }, clues: {}, turn: me, ts: now - 2 * H, data: { board, last: 31 }, v: 3 });
  put("presence", bf, { game: "gdemo2", t: now });
  st.seen = { [bf]: now - 4 * 60e3, [me]: now };
  put("sim", "av_" + bf, { skin: "#8A5A3B", hair: "#1A1210", style: "fade", top: "shirt", bottom: "jeans", shoes: "#FFFFFF", lips: "#7A3E3E" });
  // baby is left for her to create (the fun part)
}

let replyTimer;
function bot(col, doc, bf, me, opts) {
  if (col === "games") return playBot(doc.id, bf);
  if (doc.by === bf) return;
  const later = (ms, fn) => setTimeout(fn, ms);
  if (col === "messages" && !doc.deleted && !doc.reactions) {
    clearTimeout(replyTimer);
    replyTimer = later(1800 + Math.random() * 1800, () => {
      const r = Math.random();
      const reply = doc.type === "image" ? { type: "text", text: "omg 😍😍 send more" } : doc.type === "voice" ? { type: "text", text: "your voice 🥹 I'm replaying it" } : r < 0.18 ? { type: "sticker", sticker: ["🥰", "😘", "🫶", "😂"][Math.floor(Math.random() * 4)] } : { type: "text", text: SWEET_REPLIES[Math.floor(Math.random() * SWEET_REPLIES.length)] };
      store.botPut("messages", "m" + uid(), { ...reply, by: bf, ts: Date.now() });
      store.botPut("profiles", bf, { ...store.docs.profiles[bf], readAt: Date.now() });
      if (Math.random() < 0.35) store.botPut("messages", doc.id, { ...store.docs.messages[doc.id], reactions: { [bf]: "❤️" } });
    });
  }
  if (col === "posts" && doc.media && !doc.reactions?.[bf]) {
    later(2500, () => {
      const p = store.docs.posts[doc.id];
      store.botPut("posts", doc.id, { ...p, seenBy: { [bf]: Date.now() }, reactions: { ...(p.reactions || {}), [bf]: "😍" } });
      store.botPut("messages", "m" + uid(), { by: bf, type: "text", text: "you look so cute here 🥹", ts: Date.now(), ref: { post: doc.id, media: doc.media } });
    });
  }
  if (col === "taps") later(2600, () => store.botPut("taps", "t" + uid(), { by: bf, ts: Date.now() }));
  if (col === "presence" && doc.holding) {
    const cur = store.docs.presence?.[bf];
    if (!cur?.holding || Date.now() - cur.holding > 3000) later(1300, () => {
      let n = 0; const iv = setInterval(() => { store.botPut("presence", bf, { by: bf, holding: Date.now() }); if (++n > 5) clearInterval(iv); }, 1200);
    });
  }
  if (col === "games") playBot(doc.id, bf);
  if (col === "sim") simBot(doc, bf, me);
  if (col === "baby" && doc.turn?.feed === bf && !opts?.merge) return;
}

function playBot(id, bf) {
  setTimeout(() => {
    const s = store.docs.games?.[id];
    if (!s) return;
    if (s.status === "invite" && s.invitedBy !== bf) {
      store.botPut("presence", bf, { by: bf, game: id, t: Date.now() });
      clearInterval(window.__lbBotIv);
      window.__lbBotIv = setInterval(() => store.botPut("presence", bf, { by: bf, game: id, t: Date.now() }), 8000);
      store.botPut("games", id, { ...s, status: "active", turn: s.starter, startedAt: Date.now(), v: (s.v || 0) + 1 });
      const n = store.docs.games[id];
      if (n.turn === bf) playBot(id, bf);
      return;
    }
    if (s.status !== "active" || s.turn !== bf) return;
    const next = botMove(JSON.parse(JSON.stringify(s)), bf);
    if (!next) return;
    finalize(next);
    next.v = (s.v || 0) + 1;
    store.botPut("games", id, next);
    if (next.status === "active" && next.turn === bf) playBot(id, bf);
    else if (next.status === "active" && next.type === "tod" && next.data.player === bf && next.data.phase !== "rate") playBot(id, bf);
  }, 1500 + Math.random() * 1200);
}

function simBot(doc, bf, me) {
  const reqs = Object.entries(store.docs.sim?.world?.requests || {}).filter(([, r]) => r && r.status === "pending" && r.by === me);
  for (const [id, r] of reqs) {
    if (window.__lbAsked?.[id]) continue;
    (window.__lbAsked = window.__lbAsked || {})[id] = 1;
    setTimeout(async () => {
      const { runRequest } = await import("../screens/Life.jsx");
      const err = await runRequest(r);
      const w = store.docs.sim.world;
      store.botPut("sim", "world", { ...w, requests: { ...w.requests, [id]: { ...r, status: err ? "declined" : "approved" } } });
      store.botPut("messages", "m" + uid(), { by: bf, type: "text", text: err ? "we can't afford that yet 😭" : r.type === "kiss" ? "😘😘😘" : r.type === "hug" ? "come here 🤗" : "yes baby, let's do it 💞", ts: Date.now(), sim: true });
    }, 2600);
  }
  const later = (ms, fn) => setTimeout(fn, ms);
  const put = (id, patch) => { const cur = store.docs.sim?.[id] || {}; const merge = (a, b) => { const o = { ...a }; for (const k in b) o[k] = b[k] && typeof b[k] === "object" && !Array.isArray(b[k]) && a?.[k] && typeof a[k] === "object" ? merge(a[k], b[k]) : b[k]; return o; }; store.botPut("sim", id, merge(cur, patch)); };
  const w = store.docs.sim?.world || {};
  if (doc.id === "pos_" + me && doc.place) {
    const mine = store.docs.sim?.["pos_" + bf] || {};
    if (mine.place !== doc.place || Math.abs((mine.x || 0) - (doc.x ?? 50)) > 25) later(1800, () => put("pos_" + bf, { place: doc.place, x: Math.min(90, (doc.x ?? 45) + 14), y: doc.y ?? 80, pose: "walk", face: -1, t: Date.now() }));
    later(3200, () => put("pos_" + bf, { pose: "stand", t: Date.now() }));
  }
  if (doc.id === "world" && w.cook?.status === "cooking" && w.cook.turn === bf) later(2200, () => {
    const steps = { jollof: 6, pancakes: 5, pasta: 5, dodo: 4 }[w.cook.recipe] || 5;
    put("world", { cook: { step: w.cook.step + 1, turn: me, status: w.cook.step + 1 >= steps ? "ready" : "cooking" } });
  });
  if (doc.id === "world" && w.moment && w.moment.by === me && !doc.__bot) later(2500, () => store.botPut("messages", "m" + uid(), { by: bf, type: "text", text: w.moment.type === "kiss" ? "😘😘" : "come here 🤗", ts: Date.now(), sim: true }));
  const o = store.docs.sim?.outing;
  if (doc.id === "outing" && o) {
    if (o.stage === "invite" && o.by === me) later(2000, () => put("outing", { stage: "dress", ready: { [me]: false, [bf]: false }, stageAt: Date.now(), ts: Date.now() }));
    if ((o.stage === "dress" || o.stage === "arriving" || o.stage === "ridehome") && !o.ready?.[bf]) later(2600, () => put("outing", { ready: { [bf]: true }, ts: Date.now() }));
  }
}
