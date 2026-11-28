// Runs hourly (pg_cron): daily question ping, Sunday letter reminders and "check on them" nudges.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
webpush.setVapidDetails("mailto:lovebirds@example.com", Deno.env.get("VAPID_PUBLIC")!, Deno.env.get("VAPID_PRIVATE")!);

type Msg = { title: string; body: string; url: string };
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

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
async function send(cid: string, uid: string, payload: Msg) {
  const { data } = await sb.from("lb_subs").select("endpoint, sub").eq("cid", cid).eq("uid", uid);
  for (const row of data || []) {
    try { await webpush.sendNotification(row.sub, JSON.stringify(payload), { TTL: 43200 }); }
    catch (e) { const c = (e as { statusCode?: number }).statusCode; if (c === 404 || c === 410) await sb.from("lb_subs").delete().eq("endpoint", row.endpoint); }
  }
}

Deno.serve(async (req) => {
  if (req.headers.get("x-lb-secret") !== Deno.env.get("LB_SECRET")) return new Response("unauthorized", { status: 401 });
  const now = Date.now();
  const { data: couples } = await sb.from("lb_couples").select("cid, users");
  for (const c of couples || []) {
    if (!c.users || c.users.length < 2) continue;
    const { count } = await sb.from("lb_subs").select("endpoint", { count: "exact", head: true }).eq("cid", c.cid);
    if (!count) continue;
    const profiles: Record<string, any> = {};
    for (const u of c.users) profiles[u] = await doc(c.cid, "profiles", u);
    for (const u of c.users) {
      const p = c.users.find((x: string) => x !== u);
      const me = profiles[u], them = profiles[p];
      if (!me || !them) continue;
      const nick = me.calls || them.name || "your love";
      const { date, hour, weekday } = localParts(me.tz);
      if (hour < 8 || hour >= 22) continue;
      const { data: stRow } = await sb.from("lb_nudge").select("st").eq("cid", c.cid).eq("uid", u).maybeSingle();
      const st: any = stRow?.st || {};
      const { data: seenRow } = await sb.from("lb_seen").select("t").eq("cid", c.cid).eq("uid", u).maybeSingle();
      const seen = Number(seenRow?.t || 0);
      let msg: Msg | null = null;

      if (weekday === "Sun" && hour >= 9 && st.letterIn !== date && (await doc(c.cid, "letters", `${date}_${p}`))) {
        msg = { title: "💌 Your Sunday letter arrived", body: `${nick} wrote you something long and lovely. Grab a tea and open it.`, url: "/#us" };
        st.letterIn = date;
      }
      if (!msg && weekday === "Sun" && hour >= 16 && st.letterOut !== date && !(await doc(c.cid, "letters", `${sundayOf(date)}_${u}`))) {
        msg = { title: "✍️ It's Sunday letter day", body: `Don't leave ${nick} waiting. Write them a long one today 💞`, url: "/#us" };
        st.letterOut = date;
      }
      if (!msg && hour >= 9 && st.q !== date) {
        msg = { title: "💭 Today's question is here", body: `Answer it to unlock what ${nick} said. No peeking 👀`, url: "/#home" };
        st.q = date;
      }
      if (!msg && now - seen > 5 * 3600e3 && now - (st.last || 0) > 5 * 3600e3) {
        msg = pick([
          { title: "🥺 Hey you", body: `Have you checked on ${nick} today?`, url: "/" },
          { title: "💭 Psst", body: `${nick} might be thinking about you right now.`, url: "/" },
          { title: `📸 What's ${nick} up to?`, body: `See what ${nick} has been up to today.`, url: "/" },
          { title: "🍼 The baby misses you", body: `Your little one needs feeding, and ${nick} needs a hello.`, url: "/#baby" },
          { title: "🎮 Rematch?", body: `${nick} is waiting for a game. Who's wearing the crown tonight? 👑`, url: "/#play" },
          { title: "💞 Little reminder", body: `Send ${nick} something sweet. It takes 3 seconds.`, url: "/#chat" },
        ]);
      }
      if (msg) {
        st.last = now;
        await sb.from("lb_nudge").upsert({ cid: c.cid, uid: u, st });
        await send(c.cid, u, msg);
      }
    }
  }
  return new Response("ok");
});
