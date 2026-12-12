"""Record dynamic GET responses from the live store into <site>/_mock.
usage: python -I record.py <cookie_jar> <site_dir>
"""
import sys, os, re, json, gzip, hashlib, glob, urllib.parse, urllib.request, http.cookiejar
from concurrent.futures import ThreadPoolExecutor

HOST = "nike-makknzjs.myshopify.com"; BASE = "https://" + HOST
JAR, SITE = sys.argv[1], sys.argv[2]
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36"
cj = http.cookiejar.MozillaCookieJar(); cj.load(JAR + ".fixed", ignore_discard=True, ignore_expires=True)
opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(cj))
MOCK = os.path.join(SITE, "_mock"); os.makedirs(os.path.join(MOCK, "r"), exist_ok=True)
RAW = os.path.join(SITE, "_raw")

def key(url):
    p = urllib.parse.urlsplit(url)
    q = sorted(urllib.parse.parse_qsl(p.query, keep_blank_values=True))
    path = p.path.rstrip("/") or "/"
    return path + ("?" + urllib.parse.urlencode(q) if q else "")

urls = set()
raw = {f: open(f, encoding="utf-8").read() for f in glob.glob(os.path.join(RAW, "*.html"))}
prods = json.load(open(os.path.join(os.path.dirname(JAR), "products.json")))["products"]

# products: option values, variants, product-card section renders
for p in prods:
    h = p["handle"]; page = raw[os.path.join(RAW, "products__%s.html" % h)]
    ovs = sorted(set(re.findall(r'data-option-value-id="(\d+)"', page)))
    for ov in ovs:
        urls.add(f"/products/{h}?option_values={ov}")
        urls.add(f"/products/{h}?option_values={ov}&section_id=section-rendering-product-card")
    urls.add(f"/products/{h}?section_id=section-rendering-product-card")
    for v in p["variants"]:
        urls.add(f"/products/{h}?variant={v['id']}")
    for m in re.finditer(r'<product-recommendations(.*?)>', page, re.S):
        a = dict(re.findall(r'data-([a-z-]+)="([^"]*)"', m.group(1)))
        urls.add(f"{a['url']}&product_id={a['product-id']}&section_id={a['section-id']}&intent={a['intent']}")

# search
words = ["luka", "air", "jordan", "retro", "tatum", "orbit", "hoodie", "black", "sweatshirt", "plus", "tshirt",
         "blazzer", "blazer", "nike", "nikey", "shoe", "shoes", "men", "shirt", "sweat", "12", "5"]
pref = set()
for w in words:
    for i in range(1, len(w) + 1): pref.add(w[:i])
for q in sorted(pref) + ["air jordan", "tatum 5", "luka 5", "hoodie black", "zzzzqx"]:
    urls.add("/search/suggest?" + urllib.parse.urlencode({"q": q, "resources[limit_scope]": "each", "section_id": "predictive-search"}))
for q in words + ["air jordan", "tatum 5", "luka 5", "hoodie black", "zzzzqx"]:
    urls.add("/search?" + urllib.parse.urlencode({"q": q}))
    urls.add("/search?" + urllib.parse.urlencode({"q": q, "options[prefix]": "last"}))
# recently-viewed style lookups for single products
for p in prods:
    urls.add("/search?" + urllib.parse.urlencode({"q": f"id:{p['id']}", "resources[type]": "product"}))

for sid in ["predictive-search-empty", "predictive-search", "cart-drawer-section"]:
    urls.add("/?section_id=" + sid)
# collections: sort x availability
sorts = ["manual", "best-selling", "title-ascending", "title-descending", "price-ascending", "price-descending",
         "created-ascending", "created-descending"]
for c in ["all", "frontpage", "men", "shoes"]:
    for s in sorts + [None]:
        for av in [None, "1", "0"]:
            q = []
            if av: q.append(("filter.v.availability", av))
            if s: q.append(("sort_by", s))
            if q: urls.add(f"/collections/{c}?" + urllib.parse.urlencode(q))
    for lo, hi in [("0", "149"), ("150", "199"), ("0", "199"), ("149", "149"), ("199", "199")]:
        urls.add(f"/collections/{c}?" + urllib.parse.urlencode([("filter.v.price.gte", lo), ("filter.v.price.lte", hi)]))
for s in sorts + ["relevance"]:
    urls.add("/search?" + urllib.parse.urlencode({"q": "nike", "sort_by": s}))

index_path = os.path.join(MOCK, "index.json")
index = json.load(open(index_path)) if os.path.exists(index_path) else {}

def get(u):
    k = key(u)
    if k in index and index[k]["s"] == 200: return k, None, "cached"
    import time
    for attempt in range(6):
      try:
        req = urllib.request.Request(BASE + u, headers={"User-Agent": UA})
        with opener.open(req, timeout=60) as r:
            return k, (r.status, r.headers.get("Content-Type", ""), r.read()), None
      except urllib.error.HTTPError as e:
        if e.code == 429: time.sleep(4 * (attempt + 1)); continue
        return k, (e.code, e.headers.get("Content-Type", ""), e.read()), None
      except Exception as e:
        return k, None, str(e)
    return k, None, "429 exhausted"

print("urls", len(urls))
fails = 0
with ThreadPoolExecutor(2) as ex:
    for k, res, err in ex.map(get, sorted(urls)):
        if res is None:
            if err != "cached": fails += 1; print("FAIL", k, err)
            continue
        st, ct, body = res
        name = hashlib.md5(k.encode()).hexdigest()[:16] + ".gz"
        open(os.path.join(MOCK, "r", name), "wb").write(gzip.compress(body))
        index[k] = {"f": name, "s": st, "t": ct.split(";")[0]}
json.dump(index, open(index_path, "w"), indent=0, sort_keys=True)
print("recorded", len(index), "fails", fails)
