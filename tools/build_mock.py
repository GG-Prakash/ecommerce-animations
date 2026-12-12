"""Build _mock/cart-data.js (cart section templates + product catalogue) for the client cart mock.
usage: python -I build_mock.py <cap_dir> <site_dir>
"""
import sys, os, re, json
CAP, SITE = sys.argv[1], sys.argv[2]
RAW = os.path.join(SITE, "_raw")

def section(html, sid):
    m = re.search(r'<div\s+id="shopify-section-%s"[^>]*>' % re.escape(sid), html)
    if not m: return None
    i = m.start(); depth = 0
    for t in re.finditer(r'<(/?)div\b[^>]*>', html[i:]):
        depth += -1 if t.group(1) else 1
        if depth == 0: return html[i:i + t.end()]

def rd(p): return open(p, encoding="utf-8").read()

DRAWER = "cart-drawer-section"
cartpage_filled = rd(os.path.join(CAP, "cartpage.html"))
page_sid = re.search(r'id="shopify-section-(template--[^"]*__cart-section)"', cartpage_filled).group(1)
drawer_filled = json.load(open(os.path.join(CAP, "drawer2.json"), encoding="utf-8"))[DRAWER]
ref_cart = json.load(open(os.path.join(CAP, "cart.json"), encoding="utf-8"))

tpl = {
    DRAWER: {"filled": drawer_filled, "empty": section(rd(os.path.join(RAW, "index.html")), DRAWER)},
    page_sid: {"filled": section(cartpage_filled, page_sid), "empty": section(rd(os.path.join(RAW, "cart.html")), page_sid)},
}
for k, v in tpl.items():
    assert v["filled"] and v["empty"], k

# reference line item = the one with quantity 2 (unit price != line price)
ref = next(i for i in ref_cart["items"] if i["quantity"] == 2)
ref_index = ref_cart["items"].index(ref) + 1

def local_img(src):
    # cdn.shopify.com/s/files/.../files/NAME?v=  ->  //HOST/cdn/shop/files/NAME?v=  (rewritten later by server)
    name = src.split("/files/")[-1].split("?")[0]
    return "//nike-makknzjs.myshopify.com/cdn/shop/files/" + name

prods = json.load(open(os.path.join(CAP, "products.json"), encoding="utf-8"))["products"]
catalog = {}
for p in prods:
    imgs = {im["id"]: im for im in p["images"]}
    for v in p["variants"]:
        im = imgs.get(v.get("image_id")) or (p["images"][0] if p["images"] else None)
        catalog[str(v["id"])] = {
            "product_id": p["id"], "handle": p["handle"], "product_title": p["title"], "vendor": p["vendor"],
            "product_type": p["product_type"], "variant_title": v["title"], "sku": v.get("sku") or "",
            "price": round(float(v["price"]) * 100), "compare_at_price": round(float(v["compare_at_price"]) * 100) if v.get("compare_at_price") else None,
            "available": v.get("available", True), "grams": v.get("grams", 0), "taxable": v.get("taxable", True),
            "requires_shipping": v.get("requires_shipping", True),
            "options": [{"name": o["name"], "value": v["option%d" % (n + 1)]} for n, o in enumerate(p["options"])],
            "only_default": len(p["variants"]) == 1 and v["title"] == "Default Title",
            "image": {"url": local_img(im["src"]), "width": im["width"], "height": im["height"], "alt": im.get("alt") or ""} if im else None,
            "description": re.sub(r"<[^>]+>", "", p.get("body_html") or "")[:500],
        }

data = {"tpl": tpl, "ref": ref, "refIndex": ref_index, "refTotal": ref_cart["total_price"], "refCount": ref_cart["item_count"],
        "catalog": catalog, "pageSectionId": page_sid, "drawerSectionId": DRAWER}
out = os.path.join(SITE, "_mock", "cart-data.js")
open(out, "w", encoding="utf-8").write("window.__MOCK_CART__=" + json.dumps(data, separators=(",", ":")) + ";\n")
print("wrote", out, os.path.getsize(out), "bytes; page section", page_sid, "ref", ref["key"], ref_index)
