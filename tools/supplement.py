"""Find asset URLs (plain and JSON-escaped) in all raw pages + recorded responses + local css/js; download missing ones.
usage: python -I supplement.py <cookie_jar> <site_dir>
"""
import sys, os, re, json, gzip, glob
sys.argv = [sys.argv[0], sys.argv[1], sys.argv[2]]
import importlib.util
spec = importlib.util.spec_from_file_location("mirrorlib", os.path.join(os.path.dirname(__file__), "mirror_lib.py"))
SITE = sys.argv[2]

HOST = "nike-makknzjs.myshopify.com"
texts = []
for f in glob.glob(os.path.join(SITE, "_raw", "*.html")):
    texts.append(open(f, encoding="utf-8").read())
idx = json.load(open(os.path.join(SITE, "_mock", "index.json")))
for v in idx.values():
    texts.append(gzip.decompress(open(os.path.join(SITE, "_mock", "r", v["f"]), "rb").read()).decode("utf-8", "replace"))
for f in glob.glob(os.path.join(SITE, "cdn", "**", "*.css"), recursive=True) + glob.glob(os.path.join(SITE, "_mock", "*.js")):
    texts.append(open(f, encoding="utf-8", errors="replace").read())

URL_RE = re.compile(r'(?:https?:)?(?:\\?/\\?/)(%s|cdnjs\.cloudflare\.com|static\.joonsite\.com|cdn\.shopify\.com)((?:\\?/)[^\s"\'<>)\\,]*(?:\\/[^\s"\'<>)\\,]*)*)' % re.escape(HOST))
found = set()
for t in texts:
    for m in URL_RE.finditer(t):
        host, path = m.group(1), m.group(2).replace("\\/", "/").replace("&amp;", "&").replace("\\u0026", "&")
        found.add("https://" + host + path)

exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "mirror.py"), encoding="utf-8").read().split('PAGES = [')[0].replace('JAR, OUT = sys.argv[1], sys.argv[2]', 'JAR, OUT = sys.argv[1], sys.argv[2]'))
# helpers from mirror.py (local_for/want/img_fetch_url) are defined below the PAGES list; re-exec just those
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "mirror.py"), encoding="utf-8").read()
for fn in ("asset_map = {}", "IMG_EXT", "def norm", "def local_for", "def want", "def img_fetch_url"):
    pass
start = src.index("asset_map = {}"); end = src.index("ATTR_RE")
exec(src[start:end])

missing = []
for u in sorted(found):
    if not want(u): continue
    loc = local_for(u)
    if not os.path.exists(os.path.join(SITE, loc.lstrip("/"))):
        missing.append((u, loc))
print("referenced", len(found), "missing", len(missing))
from concurrent.futures import ThreadPoolExecutor
def grab(x):
    u, loc = x
    try:
        data, _ = fetch(img_fetch_url(u))
    except Exception as e:
        return u, str(e)
    fp = os.path.join(SITE, loc.lstrip("/")); os.makedirs(os.path.dirname(fp), exist_ok=True); open(fp, "wb").write(data)
    return u, None
fails = 0
with ThreadPoolExecutor(8) as ex:
    for u, err in ex.map(grab, missing):
        if err: fails += 1; print("FAIL", u, err)
print("downloaded", len(missing) - fails, "fails", fails)
