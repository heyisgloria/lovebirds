// Sends a web push notification to every device of one partner.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
webpush.setVapidDetails("mailto:lovebirds@example.com", Deno.env.get("VAPID_PUBLIC")!, Deno.env.get("VAPID_PRIVATE")!);

export async function sendTo(cid: string, uids: string[], payload: unknown) {
  const { data } = await sb.from("lb_subs").select("endpoint, sub, uid").eq("cid", cid).in("uid", uids);
  return await Promise.all((data || []).map(async (row) => {
    const host = new URL(row.endpoint).host;
    try {
      const r = await webpush.sendNotification(row.sub, JSON.stringify(payload), { TTL: 86400, urgency: "high" });
      return { uid: row.uid, host, status: r.statusCode };
    } catch (e) {
      const err = e as { statusCode?: number; body?: string; message?: string };
      if (err.statusCode === 404 || err.statusCode === 410) await sb.from("lb_subs").delete().eq("endpoint", row.endpoint);
      return { uid: row.uid, host, status: err.statusCode || 0, error: String(err.body || err.message || "").slice(0, 200) };
    }
  }));
}

Deno.serve(async (req) => {
  if (req.headers.get("x-lb-secret") !== Deno.env.get("LB_SECRET")) return new Response("unauthorized", { status: 401 });
  const { cid, uid, uids, payload } = await req.json();
  const res = await sendTo(cid, uids || [uid], payload);
  console.log(JSON.stringify(res));
  return new Response(JSON.stringify(res), { headers: { "content-type": "application/json" } });
});
