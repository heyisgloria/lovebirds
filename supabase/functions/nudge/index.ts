// Runs hourly (pg_cron at :07). Sends:
//  • Today's question: morning, afternoon and evening until answered
//  • Sunday letter: once a day Mon–Fri, 3× on Saturday, 4× on Sunday until written; "letter arrived" on Sunday
//  • The baby: morning wake-up cry, hungry cries, "wants to play", nap wake-ups and random "Mama!/Dada!" calls, to BOTH phones
//  • A gentle "check on them" nudge after long silence
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
webpush.setVapidDetails("mailto:lovebirds@example.com", Deno.env.get("VAPID_PUBLIC")!, Deno.env.get("VAPID_PRIVATE")!);

type Msg = { title: string; body: string; url: string; vibrate?: number[]; sticky?: boolean; tag?: string };
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
const CRY = [400, 120, 400, 120, 700, 250, 400, 120, 400, 120, 900];
const CALL = [150, 80, 150, 300, 150, 80, 150];

function localParts(tz?: string): { date: string; hour: number; weekday: string } {
  try {
    const f = new Intl.DateTimeFormat("en-CA", { timeZone: tz || "UTC", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hour12: false, weekday: "short" });
    const p = Object.fromEntries(f.formatToParts(new Date()).map((x) => [x.type, x.value]));
    return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) % 24, weekday: p.weekday };
  } catch {
    return localParts("UTC");
  }
}
function sundayOf(dateStr: string) {
  const d = new Date(dateStr + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + ((7 - d.getUTCDay()) % 7));
  return d.toISOString().slice(0, 10);
}
async function doc(cid: string, col: string, id: string) {
  const { data } = await sb.from("lb_docs").select("doc").eq("cid", cid).eq("col", col).eq("id", id).maybeSingle();
  return data?.doc ?? null;
}
async function getState(cid: string, key: string) {
  const { data } = await sb.from("lb_nudge").select("st").eq("cid", cid).eq("uid", key).maybeSingle();
  return (data?.st || {}) as Record<string, any>;
}
async function setState(cid: string, key: string, st: Record<string, any>) {
  if (DRY) return;
  await sb.from("lb_nudge").upsert({ cid, uid: key, st });
}
let DRY: any[] | null = null;
async function send(cid: string, uid: string, m: Msg, feedBy = "app") {
  if (DRY) { DRY.push({ uid, title: m.title, body: m.body }); return; }
  const { data } = await sb.from("lb_subs").select("endpoint, sub").eq("cid", cid).eq("uid", uid);
  for (const row of data || []) {
    try { await webpush.sendNotification(row.sub, JSON.stringify(m), { TTL: 86400, urgency: "high" }); }
    catch (e) { const c = (e as { statusCode?: number }).statusCode; if (c === 404 || c === 410) await sb.from("lb_subs").delete().eq("endpoint", row.endpoint); }
  }
  await sb.rpc("lb_feed", { p_cid: cid, p_by: feedBy, p_for: uid, p_payload: { title: m.title, body: m.body, url: m.url } });
}

// ---- baby helpers (same maths as the app) ----
const RATES: Record<string, number> = { hunger: 6, clean: 3.2, fun: 5, energy: 4 };
function stat(baby: any, k: string, now: number) {
  const s = baby?.stats?.[k];
  if (!s) return 70;
  const hrs = (now - s.t) / 3600e3;
  if (k === "energy" && baby.sleepUntil > now) return Math.min(100, s.v + hrs * 25);
  return Math.max(0, Math.min(100, s.v - hrs * RATES[k]));
}
function parentWord(p: any, i: number) {
  if (p?.parentName) return p.parentName;
  if (p?.crown === "King") return "Dada";
  if (p?.crown === "Queen") return "Mama";
  return i === 0 ? "Mama" : "Dada";
}

async function babyTick(cid: string, users: string[], profiles: Record<string, any>, now: number) {
  const baby = await doc(cid, "baby", "main");
  if (!baby) return;
  const name = baby.name || "Baby";
  const she = baby.gender === "girl" ? "she" : "he";
  const her = baby.gender === "girl" ? "her" : "him";
  const st = await getState(cid, "baby");
  const tz = profiles[users[0]]?.tz || profiles[users[1]]?.tz;
  const { date, hour } = localParts(tz);
  const awakeHours = hour >= 7 && hour < 22;
  const both = async (fn: (uid: string, other: string) => Msg) => { for (const u of users) await send(cid, u, fn(u, users.find((x) => x !== u)!), "baby"); };
  let sent = false;

  // Morning wake-up cry (7am in the couple's time zone)
  if (hour >= 7 && hour < 10 && st.wake !== date) {
    st.wake = date;
    if (baby.sleepUntil > now && !DRY) await sb.rpc("lb_write", { p_cid: cid, p_col: "baby", p_id: "main", p_doc: { ...baby, sleepUntil: 0 } });
    await both(() => ({ title: `😭 ${name} just woke up crying`, body: `Good morning! ${she[0].toUpperCase() + she.slice(1)}'s hungry and wants a cuddle. Whoever hears this first, go feed ${her} 🍼`, url: "/#baby", vibrate: CRY, sticky: true, tag: "baby" }));
    sent = true;
  }
  // Woke up from a nap
  if (!sent && baby.sleepUntil && baby.sleepUntil < now && st.nap !== baby.sleepUntil && now - baby.sleepUntil < 3 * 3600e3) {
    st.nap = baby.sleepUntil;
    if (awakeHours) { await both(() => ({ title: `👀 ${name} is awake`, body: `Nap's over! ${she[0].toUpperCase() + she.slice(1)}'s looking for you two.`, url: "/#baby", tag: "baby" })); sent = true; }
  }
  // Hungry cry
  if (!sent && awakeHours && stat(baby, "hunger", now) < 30 && now - (st.cry || 0) > 4 * 3600e3) {
    st.cry = now;
    await both(() => ({ title: `😭 ${name} is crying`, body: `Waaah! ${she[0].toUpperCase() + she.slice(1)}'s hungry. Who's coming with the bottle? 🍼`, url: "/#baby", vibrate: CRY, sticky: true, tag: "baby" }));
    sent = true;
  }
  // Wants to play
  if (!sent && awakeHours && stat(baby, "fun", now) < 30 && now - (st.play || 0) > 5 * 3600e3) {
    st.play = now;
    await both(() => ({ title: `🧸 ${name} wants to play!`, body: `"Play! Play!" ${she[0].toUpperCase() + she.slice(1)}'s bored and pulling at your sleeve.`, url: "/#baby", vibrate: CALL, tag: "baby" }));
    sent = true;
  }
  // Random "Mama!" / "Dada!" calls, about twice a day
  if (st.callDay !== date) { st.callDay = date; st.calls = 0; }
  if (!sent && hour >= 9 && hour < 21 && (st.calls || 0) < 2 && now - (st.call || 0) > 3 * 3600e3 && Math.random() < 0.22) {
    st.call = now; st.calls = (st.calls || 0) + 1;
    const wantedIdx = Math.floor(Math.random() * 2);
    const wanted = users[wantedIdx];
    const word = parentWord(profiles[wanted], wantedIdx);
    const n = 1 + Math.floor(Math.random() * 3);
    const cry = Array(n).fill(word).join("! ") + "!";
    await both((u) => ({
      title: `👶 ${name}: "${cry}"`,
      body: u === wanted ? `${she[0].toUpperCase() + she.slice(1)} wants YOU 🥺 Go see ${her}.` : `${she[0].toUpperCase() + she.slice(1)}'s calling for ${profiles[u]?.calls || "your love"}. Tell them, or go yourself 😌`,
      url: "/#baby", vibrate: CALL, tag: "baby-call",
    }));
  }
  await setState(cid, "baby", st);
}

Deno.serve(async (req) => {
  if (req.headers.get("x-lb-secret") !== Deno.env.get("LB_SECRET")) return new Response("unauthorized", { status: 401 });
  DRY = new URL(req.url).searchParams.get("dry") ? [] : null;
  const now = Date.now();
  const { data: couples } = await sb.from("lb_couples").select("cid, users");
  for (const c of couples || []) {
    if (!c.users || c.users.length < 2) continue;
    const { count } = await sb.from("lb_subs").select("endpoint", { count: "exact", head: true }).eq("cid", c.cid);
    if (!count) continue;
    const profiles: Record<string, any> = {};
    for (const u of c.users) profiles[u] = await doc(c.cid, "profiles", u);
    try { await babyTick(c.cid, c.users, profiles, now); } catch (e) { console.log("baby", String(e)); }

    for (const u of c.users) {
      const p = c.users.find((x: string) => x !== u)!;
      const me = profiles[u], them = profiles[p];
      if (!me || !them) continue;
      const nick = me.calls || them.name || "your love";
      const { date, hour, weekday } = localParts(me.tz);
      if (hour < 8 || hour >= 23) continue;
      const st = await getState(c.cid, u);
      const { data: seenRow } = await sb.from("lb_seen").select("t").eq("cid", c.cid).eq("uid", u).maybeSingle();
      const seen = Number(seenRow?.t || 0);
      const msgs: Msg[] = [];

      // 1. Today's question — 9am, 2pm, 7pm until answered
      const answered = await doc(c.cid, "answers", `${date}_${u}`);
      if (!answered) {
        const theyAnswered = await doc(c.cid, "answers", `${date}_${p}`);
        const slots: [number, string, Msg][] = [
          [9, "q9", { title: "💭 Today's question is here", body: theyAnswered ? `${nick} already answered! Answer yours to unlock it 🔒` : `Answer it, then see what ${nick} says. No peeking 👀`, url: "/#home" }],
          [14, "q14", { title: "⏰ Still waiting on you", body: theyAnswered ? `${nick} answered hours ago… their answer is locked until you reply 🔒` : `You haven't answered today's question yet. It takes one minute 💭`, url: "/#home" }],
          [19, "q19", { title: "🌙 Last call for today's question", body: `It disappears at midnight. Answer now so you don't break your streak 🔥`, url: "/#home" }],
        ];
        for (const [h, key, m] of slots) if (hour >= h && hour < h + 3 && st[key] !== date) { st[key] = date; msgs.push(m); break; }
      }

      // 2. Sunday letter
      const sunday = sundayOf(date);
      const mine = await doc(c.cid, "letters", `${sunday}_${u}`);
      const theirs = await doc(c.cid, "letters", `${sunday}_${p}`);
      if (weekday === "Sun" && hour >= 9 && theirs && st.letterIn !== date) {
        st.letterIn = date;
        msgs.push(mine
          ? { title: "💌 Your Sunday letter arrived", body: `${nick} wrote you something long and lovely. Grab a tea and open it.`, url: "/#us" }
          : { title: "💌 A letter is waiting for you", body: `${nick} has written your Sunday letter, but you can only open it after you write yours ✍️`, url: "/#us" });
      }
      if (!mine) {
        const daysLeft = Math.round((new Date(sunday + "T12:00:00Z").getTime() - new Date(date + "T12:00:00Z").getTime()) / 86400e3);
        let slot: string | null = null;
        if (["Mon", "Tue", "Wed", "Thu", "Fri"].includes(weekday) && hour >= 18) slot = "wk";
        if (weekday === "Sat") slot = hour >= 20 ? "s3" : hour >= 15 ? "s2" : hour >= 10 ? "s1" : null;
        if (weekday === "Sun") slot = hour >= 20 ? "u4" : hour >= 17 ? "u3" : hour >= 13 ? "u2" : hour >= 9 ? "u1" : null;
        const key = slot ? `letter_${date}_${slot}` : null;
        if (key && !st[key]) {
          st[key] = 1;
          if (weekday === "Sat") msgs.push({ title: "⚠️ Sunday letter is due TOMORROW", body: theirs ? `${nick} already wrote theirs 👀 Don't be the one who didn't.` : `Write ${nick} a long one today. Tomorrow it gets delivered 💌`, url: "/#us" });
          else if (weekday === "Sun") msgs.push({ title: "✍️ It's Sunday letter day!", body: theirs ? `${nick}'s letter is waiting, locked until you write yours 🔒` : `Don't leave ${nick} waiting. Write them something long today 💞`, url: "/#us" });
          else msgs.push({ title: `💌 Sunday letter: ${daysLeft} day${daysLeft === 1 ? "" : "s"} left`, body: `Start writing to ${nick} a little each day. It's sealed until Sunday.`, url: "/#us" });
        }
      }

      // 3. Gentle "check on them" after 6 quiet hours
      if (!msgs.length && now - seen > 6 * 3600e3 && now - (st.last || 0) > 6 * 3600e3) {
        msgs.push(pick([
          { title: "🥺 Hey you", body: `Have you checked on ${nick} today?`, url: "/" },
          { title: "💭 Psst", body: `${nick} might be thinking about you right now.`, url: "/" },
          { title: `📸 What's ${nick} up to?`, body: `See what ${nick} has been up to today.`, url: "/" },
          { title: "💞 Little reminder", body: `Send ${nick} something sweet. It takes 3 seconds.`, url: "/#chat" },
        ]));
      }
      if (msgs.length) {
        st.last = now;
        await setState(c.cid, u, st);
        for (const m of msgs) await send(c.cid, u, m);
      }
    }
  }
  return new Response(DRY ? JSON.stringify(DRY, null, 1) : "ok");
});
