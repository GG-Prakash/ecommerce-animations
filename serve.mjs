#!/usr/bin/env node
/**
 * Offline dev server for the Ecommerse Animations (Shopify Horizon) storefront clone.
 * Zero dependencies:  node serve.mjs [port]
 *
 * - Serves mirrored pages from _raw/ on their storefront URLs (/products/x, /collections/y, ...)
 * - Answers dynamic theme requests (variant switching, section rendering, filters, sort,
 *   predictive search, recommendations) from recordings in _mock/
 * - Rewrites storefront CDN URLs to the local copies and strips Shopify analytics / checkout scripts
 * - Injects the client-side cart mock (_mock/shim.js); cart state lives in localStorage
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.argv[2] || process.env.PORT || 4173);
const HOST = 'nike-makknzjs.myshopify.com';
const INDEX = JSON.parse(fs.readFileSync(path.join(ROOT, '_mock', 'index.json'), 'utf8'));

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif', '.avif': 'image/avif',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf', '.mp4': 'video/mp4', '.webm': 'video/webm',
  '.ico': 'image/x-icon', '.map': 'application/json', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json',
};

// ---------- URL mapping (mirrors mirror.py local_for) ----------
const KEEP_Q = new Set(['v', 'width', 'height', 'crop', 'format', '_']);
function localFor(abs) {
  let u;
  try { u = new URL(abs); } catch { return null; }
  let p = decodeURIComponent(u.pathname);
  if (u.host !== HOST) p = '/_ext/' + u.host + p;
  if (p.endsWith('/')) p += 'index';
  let ext = path.posix.extname(p);
  let root = ext ? p.slice(0, -ext.length) : p;
  if (!ext && u.searchParams.get('format')) ext = '.' + u.searchParams.get('format');
  const extra = [...u.searchParams.keys()].some((k) => !KEEP_Q.has(k));
  if (extra) root += '_' + crypto.createHash('md5').update(u.search.slice(1)).digest('hex').slice(0, 8);
  return root + ext;
}
const existsCache = new Map();
function exists(rel) {
  if (!existsCache.has(rel)) existsCache.set(rel, fs.existsSync(path.join(ROOT, rel)));
  return existsCache.get(rel);
}

const URL_RE = new RegExp(String.raw`(?:https?:)?(\\?\/\\?\/)(${HOST.replace(/\./g, '\\.')}|cdnjs\.cloudflare\.com|static\.joonsite\.com|cdn\.shopify\.com)((?:\\?\/)[^\s"'<>)\\,]*(?:\\\/[^\s"'<>)\\,]*)*)`, 'g');
function rewriteUrls(text) {
  return text.replace(URL_RE, (all, slashes, host, rest) => {
    const escaped = slashes.includes('\\');
    const p = rest.replace(/\\\//g, '/').replace(/&amp;/g, '&').replace(/\\u0026/g, '&');
    const local = localFor('https://' + host + p);
    let out = null;
    if (local && exists(local)) { const qi = p.indexOf('?'); out = local + (qi >= 0 ? p.slice(qi) : ''); if (all.includes('&amp;')) out = out.replace(/&/g, '&amp;'); }
    else if (host === HOST && !p.startsWith('/cdn/')) out = p.replace(/&/g, all.includes('&amp;') ? '&amp;' : '&'); // storefront links -> local routes
    if (out == null) return all;
    return escaped ? out.replace(/\//g, '\\/') : out;
  });
}

// ---------- HTML post-processing ----------
const DROP_SRC = /(shopifycloud|perf-kit|portable-wallets|shop-js|checkouts\/internal|web-pixels|trekkie|monorail|web-components\/account\.js|importmap-polyfill|load_feature|remote_product_tracking|origin_trials)/;
const DROP_INLINE = /(data-source-attribution="shopify\.|id="captcha-bootstrap"|id="__st"|class="analytics"|wpmLoader|webPixelsManager|__TREKKIE|ShopifyAnalytics|SignInWithShop|shop-js|ShopifyPaypalV4|webmcp|portableWallets)/;
// Vercel Speed Insights: the /_vercel/speed-insights/ route only exists on Vercel, so the script is added only there.
const SPEED_INSIGHTS = process.env.VERCEL
  ? '<script>window.si=window.si||function(){(window.siq=window.siq||[]).push(arguments)};</script>\n<script defer src="/_vercel/speed-insights/script.js"></script>\n'
  : '';
const INJECT = '<script src="/_mock/cart-data.js"></script>\n<script src="/_mock/shim.js"></script>\n' + SPEED_INSIGHTS;

// Site customisations: renamed nav labels plus _mock/custom.css (logo, hint, CTAs, runway controls).
const NAV_RENAME = { 'Nike Orbit': 'Orbit', 'Hand Rail Pro': 'Hand Rail' };
const NAV_LABEL_RE = new RegExp(String.raw`(class="(?:menu-list__link-title|menu-drawer__menu-item-text[^"]*)"[^>]*>\s*)(${Object.keys(NAV_RENAME).join('|')})(\s*<)`, 'g');
// Extra nav item for the Singarajah module (desktop menu + mobile drawer). The theme's overflow-list moves it into
// "More" by itself when the header runs out of room.
const SG_PATH = '/pages/singarajah';
function addSingarajahNav(html, active) {
  if (html.includes(`href="${SG_PATH}"`)) return html;
  const cur = active ? ' aria-current="page"' : '';
  const desk = `<li class="menu-list__list-item" on:blur="/deactivate" on:pointerenter="/activate" on:pointerleave="/deactivate"><a href="${SG_PATH}" data-skip-node-update="true" class="menu-list__link${active ? ' menu-list__link--active' : ''}"${cur} ref="menuitem"><span class="menu-list__link-title">Singarajah</span></a></li>\n      `;
  html = html.replace(/<li\s+class="menu-list__list-item"\s+slot="more"/, (m) => desk + m);
  const drawer = `\n              <li style="--menu-drawer-animation-index: 6;" class="menu-drawer__list-item--flat"><a id="HeaderDrawer-singarajah" href="${SG_PATH}" class="menu-drawer__menu-item menu-drawer__menu-item--mainlist menu-drawer__animated-element"${cur}><span class="menu-drawer__menu-item-text wrap-text">Singarajah</span></a></li>`;
  html = html.replace(/id="HeaderDrawer-shoe-atelier"[\s\S]*?<\/li>/, (m) => m + drawer);
  return html;
}

function customize(html, { full, pathname = '' }) {
  html = html.replace(NAV_LABEL_RE, (m, pre, label, post) => pre + NAV_RENAME[label] + post);
  html = addSingarajahNav(html, pathname.replace(/\/+$/, '') === SG_PATH);
  if (full) {
    // version by mtime so edits to custom.css bypass the 5-minute static cache
    let v = 0; try { v = Math.floor(fs.statSync(path.join(ROOT, '_mock', 'custom.css')).mtimeMs); } catch {}
    const CUSTOM_CSS = `<link rel="stylesheet" href="/_mock/custom.css?v=${v}">\n`;
    const i = html.indexOf('</head>');
    html = i >= 0 ? html.slice(0, i) + CUSTOM_CSS + html.slice(i) : CUSTOM_CSS + html;
  }
  return html;
}

function processHtml(html, { full, pathname }) {
  html = html.replace(/<script\b[^>]*\bsrc="([^"]*)"[^>]*>\s*<\/script>/g, (tag, src) => (DROP_SRC.test(src) ? '' : tag));
  html = html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/g, (tag, attrs, body) => {
    if (/\bsrc=/.test(attrs)) return tag;
    return DROP_INLINE.test(attrs + body.slice(0, 600)) || /await import\("https:\/\/cdn\.shopify\.com\/shopifycloud/.test(body) ? '' : tag;
  });
  html = html.replace(/<link\b[^>]*(?:dns-prefetch|preconnect)[^>]*>/g, '');
  html = rewriteUrls(html);
  html = customize(html, { full, pathname });
  if (full) {
    const i = html.lastIndexOf('</body>');
    html = i >= 0 ? html.slice(0, i) + INJECT + html.slice(i) : html + INJECT;
  }
  return html;
}

// ---------- page / recording lookup ----------
function normKey(pathname, params) {
  const p = pathname.replace(/\/+$/, '') || '/';
  const q = [...params.entries()].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0));
  return q.length ? p + '?' + new URLSearchParams(q).toString() : p;
}
function recorded(key) {
  const e = INDEX[key];
  if (!e || e.s !== 200) return null;
  return { body: zlib.gunzipSync(fs.readFileSync(path.join(ROOT, '_mock', 'r', e.f))).toString('utf8'), type: e.t };
}
// /pages/singarajah: the captured contact page is the shell (header, cart drawer, search, footer stay the theme's own);
// its <main> is replaced by the module in _mock/singarajah/.
function singarajahPage() {
  const shell = rawPage('/pages/contact');
  if (!shell) return null;
  const dir = path.join(ROOT, '_mock', 'singarajah');
  const ver = (f) => { try { return Math.floor(fs.statSync(path.join(dir, f)).mtimeMs); } catch { return 0; } };
  // the costume Runway and Hand Rail sections (tools/build_singarajah.mjs), run by their own captured scripts
  const part = (f, cls) => { try { return `<div class="${cls}">\n${fs.readFileSync(path.join(dir, f), 'utf8')}\n</div>\n`; } catch { return ''; } };
  const section = fs.readFileSync(path.join(dir, 'section.html'), 'utf8')
    .replace('<!--SG:SECTIONS-->', part('runway.html', 'sg-runway') + part('rail.html', 'sg-rail'));
  const open = /<main\b[^>]*>/.exec(shell);
  const close = shell.lastIndexOf('</main>');
  if (!open || close < 0) return null;
  const mainTag = open[0].replace(/data-template="[^"]*"/, 'data-template="page.singarajah"');
  let html = shell.slice(0, open.index) + mainTag + '\n' + section + '\n' + shell.slice(close);
  html = html.replace(/<title>[\s\S]*?<\/title>/, '<title>Singarajah &ndash; Ecommerse Animations</title>');
  const css = `<link rel="stylesheet" href="/_mock/singarajah/singarajah.css?v=${ver('singarajah.css')}">\n`;
  const js = `<script src="/_mock/singarajah/singarajah.js?v=${ver('singarajah.js')}" defer></script>\n`;
  const h = html.indexOf('</head>');
  html = html.slice(0, h) + css + html.slice(h);
  const b = html.lastIndexOf('</body>');
  return html.slice(0, b) + js + html.slice(b);
}

function rawPage(pathname) {
  const p = pathname.replace(/\/+$/, '') || '/';
  if (p === SG_PATH) return singarajahPage();
  const name = (p === '/' ? 'index' : p.slice(1).replace(/\//g, '__')) + '.html';
  const f = path.join(ROOT, '_raw', name);
  return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null;
}
function extractSection(html, id) {
  const idRe = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const m = new RegExp(`<([a-z][a-z0-9-]*)\\b[^>]*\\bid="shopify-section-${idRe}"[^>]*>`).exec(html);
  if (!m) return null;
  const tag = m[1];
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'g');
  re.lastIndex = m.index;
  let depth = 0, t;
  while ((t = re.exec(html))) {
    depth += t[1] ? -1 : 1;
    if (depth === 0) return html.slice(m.index, re.lastIndex);
  }
  return null;
}
const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** Resolve a full page (or recorded fragment) for a GET url. Returns {body,type,status} */
function resolvePage(pathname, params) {
  const key = normKey(pathname, params);
  let r = recorded(key);
  if (r) return { ...r, status: 200 };
  if (![...params.keys()].length) {
    const raw = rawPage(pathname);
    if (raw) return { body: raw, type: 'text/html', status: 200 };
    return null;
  }
  // search: unknown query -> recorded "no results" page with the query substituted
  if (pathname === '/search' || pathname === '/search/suggest') {
    const q = params.get('q') || '';
    const ids = [...q.matchAll(/id:(\d+)/g)].map((m) => m[1]);
    if (ids.length) {
      const p2 = new URLSearchParams(params); p2.set('q', 'id:' + ids[0]);
      r = recorded(normKey(pathname, p2));
      if (r) return { ...r, status: 200 };
    }
    const lower = new URLSearchParams(params); lower.set('q', q.toLowerCase().trim());
    r = recorded(normKey(pathname, lower));
    if (r) return { ...r, status: 200 };
    const p2 = new URLSearchParams(params); p2.set('q', 'zzzzqx');
    for (const drop of [[], ['options[prefix]'], ['sort_by'], ['options[prefix]', 'sort_by']]) {
      const p3 = new URLSearchParams(p2); drop.forEach((d) => p3.delete(d));
      r = recorded(normKey(pathname, p3));
      if (r) return { body: r.body.split('zzzzqx').join(escHtml(q)), type: r.type, status: 200 };
    }
  }
  // progressively drop parameters (last-added first) until something matches
  const entries = [...params.entries()].filter(([k]) => k !== 'page');
  for (let n = entries.length - 1; n >= 0; n--) {
    const p2 = new URLSearchParams(entries.slice(0, n));
    r = recorded(normKey(pathname, p2));
    if (r) return { ...r, status: 200 };
  }
  for (const [k] of entries) {
    const p2 = new URLSearchParams(params); p2.delete(k);
    r = recorded(normKey(pathname, p2));
    if (r) return { ...r, status: 200 };
  }
  const raw = rawPage(pathname);
  return raw ? { body: raw, type: 'text/html', status: 200 } : null;
}

// ---------- mock pages ----------
const mockPage = (title, msg) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:Inter,system-ui,sans-serif;background:#fff;color:#000}
main{max-width:520px;padding:40px;text-align:center}h1{font-size:28px;margin:0 0 12px}p{color:#555;line-height:1.5}
a{display:inline-block;margin-top:20px;padding:14px 28px;background:#000;color:#fff;text-decoration:none;border-radius:999px}</style></head>
<body><main><h1>${title}</h1><p>${msg}</p><a href="/">Back to store</a></main></body></html>`;

// ---------- server ----------
function send(res, status, type, body, extra = {}) {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-cache', ...extra });
  res.end(body);
}

function serveStatic(res, rel, req) {
  const f = path.join(ROOT, rel);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return false;
  const ext = path.extname(f).toLowerCase();
  const type = MIME[ext] || 'application/octet-stream';
  if (ext === '.css' || ext === '.js' || ext === '.mjs') {
    return send(res, 200, type, rewriteUrls(fs.readFileSync(f, 'utf8')), { 'Cache-Control': 'max-age=300' }), true;
  }
  const stat = fs.statSync(f);
  const range = req.headers.range && /bytes=(\d*)-(\d*)/.exec(req.headers.range);
  if (range && (ext === '.mp4' || ext === '.webm')) {
    const start = range[1] ? Number(range[1]) : 0;
    const end = range[2] ? Number(range[2]) : stat.size - 1;
    res.writeHead(206, { 'Content-Type': type, 'Content-Range': `bytes ${start}-${end}/${stat.size}`, 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1 });
    fs.createReadStream(f, { start, end }).pipe(res);
    return true;
  }
  res.writeHead(200, { 'Content-Type': type, 'Content-Length': stat.size, 'Accept-Ranges': 'bytes', 'Cache-Control': 'max-age=3600' });
  fs.createReadStream(f).pipe(res);
  return true;
}

export { rewriteUrls };

/** Request handler: used by the local server below and by the Vercel function in api/index.mjs. */
export function handler(req, res) {
  const url = new URL(req.url, 'http://localhost');
  const { pathname, searchParams } = url;
  try {
    // static assets
    if (/^\/(cdn|_ext|_mock)\//.test(pathname) && serveStatic(res, decodeURIComponent(pathname), req)) return;
    if (pathname === '/favicon.ico') return send(res, 204, 'image/x-icon', '');

    // non-GET storefront endpoints (cart is handled client-side by _mock/shim.js)
    if (req.method === 'POST') {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        if (pathname.startsWith('/cart') && /checkout/.test(body + url.search)) {
          return send(res, 200, 'text/html; charset=utf-8', mockPage('Checkout', 'Checkout is not available in this offline UI clone. Your cart is stored locally in this browser.'));
        }
        if (pathname.startsWith('/contact')) return send(res, 303, 'text/plain', '', { Location: '/pages/contact?contact_posted=true' });
        if (pathname.startsWith('/cart')) return send(res, 303, 'text/plain', '', { Location: '/cart' });
        return send(res, 303, 'text/plain', '', { Location: '/' });
      });
      return;
    }
    if (/^\/(checkout|checkouts)/.test(pathname)) return send(res, 200, 'text/html; charset=utf-8', mockPage('Checkout', 'Checkout is not available in this offline UI clone.'));
    if (/^\/(account|customer_authentication)/.test(pathname)) return send(res, 200, 'text/html; charset=utf-8', mockPage('Account', 'Customer accounts are not available in this offline UI clone.'));

    // section rendering API: ?section_id=  (and ?sections=a,b)
    const sectionId = searchParams.get('section_id');
    const sectionsParam = searchParams.get('sections');
    if (sectionId || sectionsParam) {
      const direct = !sectionsParam && resolveRecordedExact(pathname, searchParams);
      if (direct) return send(res, 200, 'text/html; charset=utf-8', processHtml(direct, { full: false }));
      const p2 = new URLSearchParams(searchParams); p2.delete('section_id'); p2.delete('sections');
      const page = resolvePage(pathname, p2);
      if (sectionsParam) {
        const out = {};
        for (const id of sectionsParam.split(',')) {
          const s = page && extractSection(page.body, id.trim());
          out[id.trim()] = s ? processHtml(s, { full: false }) : null;
        }
        return send(res, 200, 'application/json; charset=utf-8', JSON.stringify(out));
      }
      // recorded fragment for this exact section with different params?
      const frag = resolvePage(pathname, searchParams);
      const fromPage = page && extractSection(page.body, sectionId);
      if (fromPage) return send(res, 200, 'text/html; charset=utf-8', processHtml(fromPage, { full: false }));
      const rootFrag = recorded(normKey('/', new URLSearchParams({ section_id: sectionId })));
      if (rootFrag) return send(res, 200, 'text/html; charset=utf-8', processHtml(rootFrag.body, { full: false }));
      if (frag && !/<html/i.test(frag.body.slice(0, 500))) return send(res, 200, 'text/html; charset=utf-8', processHtml(frag.body, { full: false }));
      return send(res, 404, 'text/html; charset=utf-8', '');
    }

    const page = resolvePage(pathname, searchParams);
    if (page) {
      const isHtml = /html/.test(page.type);
      const body = isHtml ? processHtml(page.body, { full: /<\/body>/i.test(page.body), pathname }) : rewriteUrls(page.body);
      return send(res, page.status, isHtml ? 'text/html; charset=utf-8' : page.type, body);
    }
    const nf = rawPage('/404-not-found');
    return send(res, 404, 'text/html; charset=utf-8', nf ? processHtml(nf, { full: true }) : 'Not found');
  } catch (err) {
    console.error(req.method, req.url, err);
    send(res, 500, 'text/plain', String(err && err.stack));
  }
}

function resolveRecordedExact(pathname, params) {
  const r = recorded(normKey(pathname, params));
  return r ? r.body : null;
}

// start a server only when run directly (node serve.mjs), not when imported by Vercel or the build script
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  http.createServer(handler).listen(PORT, () => console.log(`Ecommerse Animations clone running at http://localhost:${PORT}`));
}
