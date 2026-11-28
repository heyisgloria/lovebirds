"""One-shot setup of the Lovebirds Supabase project through the Management API.
Run: python3 supabase/setup.py   (auth comes from the environment's network secret for api.supabase.com)
Writes .env.production with the public URL, anon key and VAPID public key."""
import base64, json, os, secrets, subprocess, sys, time, urllib.request, urllib.error, uuid

API = "https://api.supabase.com/v1"
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
STATE = os.path.join(HERE, ".state.json")
state = json.load(open(STATE)) if os.path.exists(STATE) else {}

def save(): json.dump(state, open(STATE, "w"), indent=1)

def call(method, path, body=None, raw=None, ctype="application/json"):
    data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    req = urllib.request.Request(API + path, data=data, method=method, headers={"content-type": ctype, "authorization": "Bearer " + os.environ["SUPABASE_TOKEN"]})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            t = r.read().decode()
            return json.loads(t) if t.strip().startswith(("{", "[")) else t
    except urllib.error.HTTPError as e:
        msg = e.read().decode()
        raise SystemExit(f"{method} {path} -> {e.code}: {msg[:400]}")

def sql(q):
    return call("POST", f"/projects/{state['ref']}/database/query", {"query": q})

# 1. organization
if "org" not in state:
    orgs = call("GET", "/organizations")
    if not orgs:
        orgs = [call("POST", "/organizations", {"name": "Lovebirds"})]
    state["org"] = orgs[0].get("slug") or orgs[0]["id"]; save()
print("org", state["org"])

# 2. project
if "ref" not in state:
    state["db_pass"] = secrets.token_urlsafe(24)
    p = call("POST", "/projects", {"name": "lovebirds", "organization_id": state["org"], "db_pass": state["db_pass"], "region": "eu-west-2"})
    state["ref"] = p["id"]; save()
print("project", state["ref"])
for _ in range(90):
    st = call("GET", f"/projects/{state['ref']}").get("status")
    if st == "ACTIVE_HEALTHY": break
    print("waiting for project…", st); time.sleep(10)
else:
    raise SystemExit("project did not become ready")
url = f"https://{state['ref']}.supabase.co"

# 3. VAPID keys (P-256) + shared secret
if "vapid_public" not in state:
    out = subprocess.check_output(["node", "-e", """
const c=require('crypto');const e=c.createECDH('prime256v1');e.generateKeys();
const b=(x)=>x.toString('base64').replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'');
console.log(JSON.stringify({pub:b(e.getPublicKey()),priv:b(e.getPrivateKey())}))"""]).decode()
    k = json.loads(out)
    state.update(vapid_public=k["pub"], vapid_private=k["priv"], secret=secrets.token_urlsafe(32)); save()

# 4. schema (retry while the database warms up)
schema = open(os.path.join(HERE, "schema.sql")).read()
for i in range(10):
    try:
        sql(schema); break
    except SystemExit as e:
        print("schema retry", str(e)[:200]); time.sleep(15)
else:
    raise SystemExit("schema failed")
print("schema ok")

# 5. function secrets + functions
call("POST", f"/projects/{state['ref']}/secrets", [
    {"name": "VAPID_PUBLIC", "value": state["vapid_public"]},
    {"name": "VAPID_PRIVATE", "value": state["vapid_private"]},
    {"name": "LB_SECRET", "value": state["secret"]},
])
for slug in ["push", "nudge"]:
    src = open(os.path.join(HERE, "functions", slug, "index.ts"), "rb").read()
    b = "----lb" + uuid.uuid4().hex
    meta = json.dumps({"entrypoint_path": "index.ts", "name": slug, "verify_jwt": False})
    body = (f"--{b}\r\nContent-Disposition: form-data; name=\"metadata\"\r\n\r\n{meta}\r\n"
            f"--{b}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"index.ts\"\r\nContent-Type: application/typescript\r\n\r\n").encode() + src + f"\r\n--{b}--\r\n".encode()
    r = call("POST", f"/projects/{state['ref']}/functions/deploy?slug={slug}", raw=body, ctype=f"multipart/form-data; boundary={b}")
    print("function", slug, r.get("status") if isinstance(r, dict) else r)

# 6. config + hourly schedule
esc = lambda s: s.replace("'", "''")
sql(f"""insert into lb_config (k, v) values ('push_url', '{url}/functions/v1/push'), ('nudge_url', '{url}/functions/v1/nudge'), ('secret', '{esc(state['secret'])}')
on conflict (k) do update set v = excluded.v;
select cron.unschedule('lb-nudge') where exists (select 1 from cron.job where jobname = 'lb-nudge');
select cron.schedule('lb-nudge', '7 * * * *', $$ select net.http_post(url := (select v from lb_config where k = 'nudge_url'), headers := jsonb_build_object('content-type','application/json','x-lb-secret',(select v from lb_config where k = 'secret')), body := '{{}}'::jsonb) $$);""")
print("cron ok")

# 7. public keys for the app build
keys = call("GET", f"/projects/{state['ref']}/api-keys")
anon = next(k["api_key"] for k in keys if k.get("name") == "anon")
open(os.path.join(ROOT, ".env.production"), "w").write(
    f"VITE_SUPABASE_URL={url}\nVITE_SUPABASE_ANON_KEY={anon}\nVITE_VAPID_PUBLIC={state['vapid_public']}\n")
print("done", url)
