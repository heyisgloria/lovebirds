// Sends a web push notification to every device of one partner.
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
webpush.setVapidDetails("mailto:lovebirds@example.com", Deno.env.get("VAPID_PUBLIC")!, Deno.env.get("VAPID_PRIVATE")!);

export async function sendTo(cid: string, uid: string, payload: unknown) {
  const { data } = await sb.from("lb_subs").select("endpoint, sub").eq("cid", cid).eq("uid", uid);
  await Promise.all((data || []).map(async (row) => {
    try {
      await webpush.sendNotification(row.sub, JSON.stringify(payload), { TTL: 43200, urgency: "high" });
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await sb.from("lb_subs").delete().eq("endpoint", row.endpoint);
    }
  }));
}

Deno.serve(async (req) => {
  if (req.headers.get("x-lb-secret") !== Deno.env.get("LB_SECRET")) return new Response("unauthorized", { status: 401 });
  const { cid, uid, payload } = await req.json();
  await sendTo(cid, uid, payload);
  return new Response("ok");
});
