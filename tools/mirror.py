"""Mirror a password-protected Shopify storefront into a static folder.
usage: python -I mirror.py <cookie_jar> <out_dir>
"""
import sys, re, os, json, hashlib, http.cookiejar, urllib.request, urllib.parse, gzip, html
from concurrent.futures import ThreadPoolExecutor

HOST = "nike-makknzjs.myshopify.com"
BASE = "https://" + HOST
JAR, OUT = sys.argv[1], sys.argv[2]
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36"

cj = http.cookiejar.MozillaCookieJar()
# curl jars are Netscape format but may have #HttpOnly_ prefixes
lines = open(JAR, encoding="utf-8").read().replace("#HttpOnly_", "")
tmpjar = JAR + ".fixed"
open(tmpjar, "w", encoding="utf-8").write(lines if lines.startswith("# Netscape") else "# Netscape HTTP Cookie File\n" + lines)
cj.load(tmpjar, ignore_discard=True, ignore_expires=True)
opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))

def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Encoding": "gzip"})
    with opener.open(req, timeout=60) as r:
        data = r.read()
        if r.headers.get("Content-Encoding") == "gzip":
            data = gzip.decompress(data)
        return data, r.headers.get("Content-Type", "")

PAGES = ["/", "/collections/all", "/collections/frontpage", "/collections/men", "/collections/shoes",
         "/collections", "/cart", "/search", "/search?q=hoodie", "/blogs/news", "/pages/contact",
         "/pages/nike-orbit", "/pages/scene-rail", "/pages/runway", "/pages/shoe-atelier", "/pages/on-the-wire",
         "/404-not-found"]
prods = json.load(open(os.path.join(os.path.dirname(JAR), "products.json")))["products"]
PAGES += ["/products/" + p["handle"] for p in prods]

asset_map = {}   # remote absolute url -> local path (site-root-relative, starts with /)
IMG_EXT = (".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif", ".svg")

def norm(u, base=BASE + "/"):
    u = html.unescape(u.strip())
    if u.startswith("//"): u = "https:" + u
    return urllib.parse.urljoin(base, u)

def local_for(absu):
    p = urllib.parse.urlsplit(absu)
    path = urllib.parse.unquote(p.path)
    if p.netloc != HOST:
        path = "/_ext/" + p.netloc + path
    if path.endswith("/"): path += "index"
    q = urllib.parse.parse_qs(p.query)
    root, ext = os.path.splitext(path)
    if not ext and "format" in q: ext = "." + q["format"][0]
    # one local file per image (sizes collapse); other assets keep a query hash if non-version query
    extra = {k: v for k, v in q.items() if k not in ("v", "width", "height", "crop", "format", "_")}
    if extra:
        root += "_" + hashlib.md5(p.query.encode()).hexdigest()[:8]
    return root + ext

def want(absu):
    p = urllib.parse.urlsplit(absu)
    if p.scheme not in ("http", "https"): return False
    if p.netloc == HOST:
        return p.path.startswith("/cdn/") and "/shopifycloud/" not in p.path or p.path.startswith("/cdn/fonts/")
    return p.netloc in ("cdnjs.cloudflare.com", "static.joonsite.com", "cdn.jsdelivr.net", "unpkg.com", "fonts.googleapis.com", "fonts.gstatic.com") or \
        (p.netloc == "cdn.shopify.com" and "/s/files/" in p.path)

def img_fetch_url(absu):
    p = urllib.parse.urlsplit(absu)
    if os.path.splitext(p.path)[1].lower() in IMG_EXT and p.netloc == HOST:
        return urllib.parse.urlunsplit((p.scheme, p.netloc, p.path, "width=2400", ""))
    return absu

ATTR_RE = re.compile(r'''(?:src|href|data-src|poster|content|data-srcset|srcset|imagesrcset)\s*=\s*"([^"]+)"''')
CSS_URL_RE = re.compile(r'''url\(\s*['"]?([^'")]+)['"]?\s*\)''')
ABS_RE = re.compile(r'''(?:https?:)?//(?:%s|cdnjs\.cloudflare\.com|static\.joonsite\.com|cdn\.jsdelivr\.net|unpkg\.com|cdn\.shopify\.com/s/files)[^\s"'<>)\\,]+''' % re.escape(HOST))
JS_IMPORT_RE = re.compile(r'''(?:import|from)\s*\(?\s*['"](\.{1,2}/[^'"]+|/[^'"]+)['"]''')

def urls_in_text(text, base):
    found = set()
    for m in ATTR_RE.finditer(text):
        for part in m.group(1).split(","):
            u = part.strip().split(" ")[0]
            if u and not u.startswith(("data:", "#", "mailto:", "tel:", "javascript:")):
                found.add(norm(u, base))
    for m in CSS_URL_RE.finditer(text):
        if not m.group(1).startswith("data:"): found.add(norm(m.group(1), base))
    for m in ABS_RE.finditer(text):
        found.add(norm(m.group(0).replace("\\/", "/"), base))
    return found

queue, seen = set(), set()
pages_html = {}

def save(local, data):
    fp = os.path.join(OUT, local.lstrip("/"))
    os.makedirs(os.path.dirname(fp), exist_ok=True)
    open(fp, "wb").write(data)

print("fetching pages")
for pg in PAGES:
    try:
        data, _ = fetch(BASE + pg)
    except Exception as e:
        try:
            data = e.read()
        except Exception:
            print("  FAIL", pg, e); continue
    t = data.decode("utf-8", "replace")
    pages_html[pg] = t
    for u in urls_in_text(t, BASE + pg):
        if want(u): queue.add(u)
    print("  ok", pg, len(t))

def grab(u):
    loc = local_for(u)
    try:
        data, ct = fetch(img_fetch_url(u))
    except Exception as e:
        return u, loc, None, str(e)
    return u, loc, data, ct

while queue:
    batch = [u for u in queue if u not in seen]
    queue = set()
    if not batch: break
    print("assets batch", len(batch))
    with ThreadPoolExecutor(16) as ex:
        for u, loc, data, info in ex.map(grab, batch):
            seen.add(u)
            if data is None:
                print("  FAIL", u, info); continue
            asset_map[u] = loc
            save(loc, data)
            if loc.endswith((".css", ".js", ".mjs")) or "css" in (info or ""):
                t = data.decode("utf-8", "replace")
                for v in urls_in_text(t, u):
                    if want(v) and v not in seen: queue.add(v)
                if loc.endswith((".js", ".mjs")):
                    for m in JS_IMPORT_RE.finditer(t):
                        v = norm(m.group(1), u)
                        if want(v) and v not in seen: queue.add(v)

json.dump({"pages": list(pages_html), "assets": asset_map}, open(os.path.join(OUT, "_mirror_manifest.json"), "w"), indent=1)
os.makedirs(os.path.join(OUT, "_raw"), exist_ok=True)
for pg, t in pages_html.items():
    name = (pg.strip("/").replace("/", "__").replace("?", "_q_").replace("=", "-") or "index") + ".html"
    open(os.path.join(OUT, "_raw", name), "w", encoding="utf-8").write(t)
print("done", len(pages_html), "pages", len(asset_map), "assets")
