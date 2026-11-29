"""Run SQL against the project: python3 supabase/sql.py "select 1"  or  python3 supabase/sql.py -f file.sql"""
import json, os, sys, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__))
st = json.load(open(os.path.join(HERE, ".state.json")))
q = open(sys.argv[2]).read() if sys.argv[1] == "-f" else sys.argv[1]
r = urllib.request.Request(f"https://api.supabase.com/v1/projects/{st['ref']}/database/query", data=json.dumps({"query": q}).encode(), method="POST",
    headers={"content-type": "application/json", "authorization": "Bearer " + os.environ["SUPABASE_TOKEN"]})
try: print(urllib.request.urlopen(r).read().decode())
except urllib.error.HTTPError as e: print("ERROR", e.code, e.read().decode()[:600]); sys.exit(1)
