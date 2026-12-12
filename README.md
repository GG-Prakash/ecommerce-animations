# Ecommerse Animations storefront — offline UI/UX clone

A working copy of the front end of `nike-makknzjs.myshopify.com`, which runs the Shopify **Horizon 4.2.0** theme with custom
sections. It uses the store's own rendered HTML, theme CSS and JavaScript, fonts (Inter), images, videos, GSAP 3.12.2 and
three.js r128. Every layout, animation and interaction is the original code. There is no Shopify backend and no database.

## Run

```bash
npm start          # or: node serve.mjs 4173
```

Open http://localhost:4173. You need Node 18 or newer. There are no dependencies.

## Pages
- `/`: home (hanging-rack hero, scene rail, shoe orbit, runway, Lumina slider, mobile stories and more)
- `/pages/nike-orbit`, `/pages/scene-rail`, `/pages/runway`, `/pages/shoe-atelier`, `/pages/on-the-wire`, `/pages/contact`
- `/pages/singarajah`: **Singarajah** module (nav item added by `serve.mjs`). A dress-inspired design study: silk-curtain hero, an
  interactive dressing room (layer kurta, bundi, mala, stole and pagri onto a mannequin; click or drag fabric swatches to dye them),
  hanging-garment collection cards and fabric bolts that unroll on scroll. Files: `_mock/singarajah/` (`section.html`,
  `singarajah.css`, `singarajah.js`). It uses the captured contact page as its shell, so the theme header, cart and search keep working.
  The page also carries the **Runway** and **Hand Rail** animations dressed in the Singarajah costumes: six runway looks
  (kurta, bundi, sherwani, bandhgala, blazer, pagri, mala, stole) and fifteen hangers with side/front/back views. These are
  the original captured sections, with their own inline CSS and scripts unchanged, and only the products swapped for costume
  artwork. The costumes are not store products, so their add-to-bag controls are hidden. To regenerate them after changing
  the costumes, start Chrome with `--remote-debugging-port=9333` and run `node tools/build_singarajah.mjs`. It writes
  `_mock/singarajah/assets/*.svg`, `runway.html` and `rail.html`.
- `/collections/all`, `/collections/men`, `/collections/shoes`, `/collections/frontpage`
- `/products/<handle>` for all 9 products
- `/cart`, `/search?q=…`, `/blogs/news`, and a 404 page

## What works
| Feature | How it is served |
|---|---|
| Variant pickers (product page, quick add, cards) | Recorded `?option_values=` responses, morphed by the theme's own JS |
| Add to cart, cart drawer, quantity +/-, remove, cart page, header bubble | `_mock/shim.js`. A browser-side AJAX Cart API (`/cart/add.js`, `/cart/change`, `/cart/update`, `/cart.js`). It keeps the cart in localStorage and rebuilds the theme's real drawer and cart-page markup |
| Discount codes | Accepted by the API and shown as "cannot be applied", the same as the live store with no codes set up |
| Predictive search | Recorded for every prefix of product and catalogue words. Unknown terms show the real "no results" state |
| Search results page, collection sort, availability and price filters | Recorded responses. Unrecorded combinations fall back to the nearest recorded one |
| Product recommendations, quick-add modal | Recorded section renders |
| "Buy it now", account icon | Small stand-ins for Shopify's own web components. Checkout and account go to placeholder pages |

Not included: real checkout, customer accounts, Shopify Inbox chat, and analytics or pixels, which are removed.

## Layout
```
serve.mjs        zero-dependency server: routes, recorded responses, URL rewriting, script stripping
_raw/            rendered HTML of every page (kept as captured)
_mock/index.json recorded dynamic responses (gzip in _mock/r/)
_mock/shim.js    client cart mock + Buy it now / account stand-ins
_mock/cart-data.js cart section templates + product catalogue
_mock/singarajah/ the Singarajah page module (markup, scoped CSS, script)
cdn/             theme assets, fonts, images and videos at their original storefront paths
_ext/            third-party libraries (GSAP, three.js, Shopify standard events)
tools/           scripts used to capture and rebuild the clone (see below)
```

## Re-capturing from the store
`tools/` holds the capture pipeline. Log in with the storefront password to get a cookie jar first (see the curl steps in
the session notes). Then:
1. `python -I tools/mirror.py <jar> .` mirrors the pages and assets.
2. `python -I tools/record.py <jar> .` records the dynamic responses. It needs an **empty** cart in that session.
3. `python -I tools/supplement.py <jar> .` fetches assets referenced only in inline JSON.
4. `python -I tools/build_mock.py <capture_dir> .` builds the cart templates. It needs a captured 2-item cart.

`tools/cdp.mjs` and `tools/pngdiff.mjs` run the browser tests and the live-versus-clone pixel comparison.
`tools/build_singarajah.mjs` builds the costume Runway and Hand Rail sections for `/pages/singarajah`.
