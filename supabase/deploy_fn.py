"""Deploy one or more edge functions: python3 supabase/deploy_fn.py push nudge (token in SUPABASE_TOKEN)."""
import json, os, sys, uuid, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__))
st = json.load(open(os.path.join(HERE, ".state.json")))
for slug in sys.argv[1:]:
    src = open(os.path.join(HERE, "functions", slug, "index.ts"), "rb").read()
    b = "----lb" + uuid.uuid4().hex
    meta = json.dumps({"entrypoint_path": "index.ts", "name": slug, "verify_jwt": False})
    body = (f"--{b}\r\nContent-Disposition: form-data; name=\"metadata\"\r\n\r\n{meta}\r\n--{b}\r\nContent-Disposition: form-data; name=\"file\"; filename=\"index.ts\"\r\nContent-Type: application/typescript\r\n\r\n").encode() + src + f"\r\n--{b}--\r\n".encode()
    r = urllib.request.Request(f"https://api.supabase.com/v1/projects/{st['ref']}/functions/deploy?slug={slug}", data=body, method="POST",
        headers={"content-type": f"multipart/form-data; boundary={b}", "authorization": "Bearer " + os.environ["SUPABASE_TOKEN"]})
    print(slug, json.loads(urllib.request.urlopen(r).read()).get("status"))
