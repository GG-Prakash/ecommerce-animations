// Builds the Singarajah costume versions of the Runway and Hand Rail (Scene Rail) sections.
//
//   1. Renders the costume artwork as transparent SVG cut-outs in _mock/singarajah/assets/
//      (runway figures, rail side/front/back views, 4:5 piece thumbnails).
//   2. Takes the original sections from _raw/pages__runway.html and _raw/pages__scene-rail.html and swaps
//      their products for the costumes with the browser's DOMParser. Their markup, inline CSS and inline
//      animation scripts are otherwise left as captured.
//      Output: _mock/singarajah/runway.html and _mock/singarajah/rail.html (included by serve.mjs).
//
// Needs Chrome with remote debugging, as tools/cdp.mjs does:
//   chrome --headless=new --remote-debugging-port=9333
//   node tools/build_singarajah.mjs [port]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SG = path.join(ROOT, '_mock', 'singarajah');
const OUT = path.join(SG, 'assets');
const URL_BASE = '/_mock/singarajah/assets/';
const PORT = Number(process.argv[2] || 9333);
fs.mkdirSync(OUT, { recursive: true });

/* ------------------------------------------------------------------ shapes (400 x 660 garment space) */
const section = fs.readFileSync(path.join(SG, 'section.html'), 'utf8');
const P = {};
for (const m of section.matchAll(/<path id="sg-p-([a-z]+)" fill="currentColor" d="([^"]+)"/g)) P[m[1]] = m[2];
for (const k of ['kurta', 'bundi', 'sherwani', 'blazer']) if (!P[k]) throw new Error('missing garment path ' + k);
P.bandhgala = 'M200 146 162 130c-22 4-38 11-48 22-8 14-10 34-8 58l6 120-6 150c56 12 164 12 220 0l-6-150 6-120c2-24 0-44-8-58-10-11-26-18-48-22z M122 140c-24 10-38 34-40 72l-4 176 30 4 8-142 10-74z M278 140c24 10 38 34 40 72l4 176-30 4-8-142-10-74z';
P.stole = 'M126 146c20-8 40 0 54 18l112 256 14 140-34 6-10-120-106-240c-10-20-20-32-38-40zM118 160c-8 40-10 100-6 170h28c-6-60-6-120 0-160z';
P.turban = 'M156 82c-10-38 14-66 44-66s54 28 44 66c-18-10-70-10-88 0zM240 70c18 20 22 60 16 100h-10c4-36 0-68-14-88z';
P.torso = 'M200 128c-28 0-50 5-76 16-16 7-22 22-20 44l10 112c4 30 8 62 12 100l4 70h140l4-70c4-38 8-70 12-100l10-112c2-22-4-37-20-44-26-11-48-16-76-16z';
P.arms = 'M118 148c-16 8-24 28-26 62l-6 195c-1 13 17 15 18 2l10-167 8-70zM282 148c16 8 24 28 26 62l6 195c1 13-17 15-18 2l-10-167-8-70z';
P.churidar = 'M162 440h36l-4 178h-22zM202 440h36l-10 178h-22z';
P.trousers = 'M156 440h44l-4 182h-26zM200 440h44l-14 182h-26z';
P.mojari = 'M168 614c-12 2-20 10-22 18 4 6 40 6 50 2 2-10 0-18-4-20zM232 614c12 2 20 10 22 18-4 6-40 6-50 2-2-10 0-18 4-20z';
P.loafer = 'M166 616c-12 2-18 10-18 18 6 5 42 5 48 1 1-9-1-17-5-19zM234 616c12 2 18 10 18 18-6 5-42 5-48 1-1-9 1-17 5-19z';

const FORM = '#E3D9C6';
const darken = (hex, k) => {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v * (1 - k))));
  return '#' + [n >> 16, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('');
};

const DEFS = `<defs>
<pattern id="birds" width="28" height="28" patternUnits="userSpaceOnUse"><path d="M6 16c3-4 8-4 10 0 2-3 5-3 7-1-3 1-5 3-7 5-3-1-7-2-10-4z" fill="none" stroke="#E9D9AE" stroke-width=".9" opacity=".55"/><circle cx="21" cy="6" r="1.1" fill="#E9D9AE" opacity=".6"/><circle cx="4" cy="4" r=".8" fill="#E9D9AE" opacity=".45"/></pattern>
<pattern id="jacq" width="18" height="18" patternUnits="userSpaceOnUse"><path d="M9 2c3 3 3 6 0 9-3-3-3-6 0-9z" fill="none" stroke="#B39B67" stroke-width=".6" opacity=".4"/><circle cx="0" cy="18" r=".9" fill="#B39B67" opacity=".4"/><circle cx="18" cy="18" r=".9" fill="#B39B67" opacity=".4"/></pattern>
<pattern id="raga" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M11 3c4 4 4 8 0 12-4-4-4-8 0-12zM3 19h16" fill="none" stroke="#E2C27A" stroke-width=".8" opacity=".6"/></pattern>
<pattern id="velvet" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r=".7" fill="#fff" opacity=".07"/></pattern>
<pattern id="twill" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 4h8" stroke="#000" stroke-width="1" opacity=".08"/></pattern>
<pattern id="brocade" width="14" height="14" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><path d="M0 7h14" stroke="#F3E3B5" stroke-width=".7" opacity=".45"/><circle cx="7" cy="2" r="1" fill="#F3E3B5" opacity=".5"/></pattern>
<pattern id="wrap" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(-20)"><path d="M0 5h10" stroke="#000" stroke-width="1.2" opacity=".12"/></pattern>
<linearGradient id="shade" x1="0" x2="1"><stop offset="0" stop-color="#2a1b0c" stop-opacity=".3"/><stop offset=".2" stop-color="#2a1b0c" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".08"/><stop offset=".8" stop-color="#2a1b0c" stop-opacity="0"/><stop offset="1" stop-color="#2a1b0c" stop-opacity=".32"/></linearGradient>
<linearGradient id="vshade" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".16"/></linearGradient>
<linearGradient id="form" x1="0" x2="1"><stop offset="0" stop-color="#CFC4AE"/><stop offset=".5" stop-color="#EDE6D8"/><stop offset="1" stop-color="#C9BDA5"/></linearGradient>
<linearGradient id="rod" x1="0" x2="1"><stop offset="0" stop-color="#8d8d8d"/><stop offset=".5" stop-color="#e6e6e6"/><stop offset="1" stop-color="#7a7a7a"/></linearGradient>
<linearGradient id="wood" x1="0" x2="1"><stop offset="0" stop-color="#5A3820"/><stop offset=".45" stop-color="#8B5A34"/><stop offset="1" stop-color="#4A2D18"/></linearGradient>
</defs>`;

/** Fabric fill: base colour, weave/motif, side shading and a soft top-to-bottom fall-off. */
const fabric = (d, c, pat) =>
  `<path d="${d}" fill="${c}"/>${pat ? `<path d="${d}" fill="url(#${pat})"/>` : ''}<path d="${d}" fill="url(#shade)"/><path d="${d}" fill="url(#vshade)"/>`;
const GOLD = '#C9A962', GOLD_D = '#8A6E3A';
const buttons = (ys, x = 200, r = 3.4, c = GOLD) => ys.map((y) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${GOLD_D}" stroke-width=".8"/>`).join('');

/* garment renderers: front view (worn and hanging), back view */
const G = {
  kurta: {
    pat: 'jacq',
    front: (o) => fabric(P.kurta, o.c, o.pat ?? 'jacq') +
      `<path d="M168 128c12 8 52 8 64 0l2 12c-14 8-54 8-68 0z" fill="${darken(o.c, 0.18)}"/>` +
      `<path d="M200 146v156" stroke="${o.trim || GOLD}" stroke-width="1.3"/>` +
      `<path d="M98 596c60 10 144 10 204 0" stroke="${o.trim || GOLD}" stroke-width="1.6" fill="none"/>` + buttons([172, 202, 232, 262], 200, 3),
    back: (o) => fabric(P.kurta, o.c, o.pat ?? 'jacq') + `<path d="M168 128c12 8 52 8 64 0l2 12c-14 8-54 8-68 0z" fill="${darken(o.c, 0.18)}"/><path d="M200 142v458" stroke="${darken(o.c, 0.12)}" stroke-width="1"/><path d="M98 596c60 10 144 10 204 0" stroke="${o.trim || GOLD}" stroke-width="1.6" fill="none"/>`,
    hem: 600, flare: 14, sleeve: 395,
  },
  bundi: {
    front: (o) => fabric(P.bundi, o.c, o.pat ?? 'birds') +
      `<path d="M170 130c12 8 48 8 60 0l2 14c-14 8-50 8-64 0z" fill="${darken(o.c, 0.25)}"/>` +
      `<path d="M200 148v330" stroke="${GOLD}" stroke-width="1.2"/><path d="M140 252l36-5M224 247l36 5" stroke="${darken(o.c, 0.35)}" stroke-width="2"/>` +
      `<path d="M232 222l18-2 6 14-22 2z" fill="${o.square || GOLD}"/>` + buttons([180, 228, 276, 324, 372, 420], 200, 3.6),
    back: (o) => fabric('M124 150c-4 16-4 46 0 72l6 78-2 178c48 10 96 10 144 0l-2-178 6-78c4-26 4-56 0-72-8-7-22-12-40-16l-36 10-36-10c-18 4-32 9-40 16z', o.c, o.pat ?? 'birds') +
      `<path d="M170 130c12 8 48 8 60 0l2 14c-14 8-50 8-64 0z" fill="${darken(o.c, 0.25)}"/><path d="M200 146v334" stroke="${darken(o.c, 0.2)}" stroke-width="1"/><path d="M150 330h100" stroke="${darken(o.c, 0.3)}" stroke-width="3"/>${buttons([330], 150, 2.6)}${buttons([330], 250, 2.6)}`,
    hem: 478, flare: 4, sleeve: 0,
  },
  sherwani: {
    front: (o) => fabric(P.sherwani, o.c, o.pat ?? 'jacq') +
      `<path d="M166 126c12 9 56 9 68 0l2 16c-15 9-57 9-72 0z" fill="${o.trim || GOLD}"/>` +
      `<path d="M200 146v456" stroke="${o.trim || GOLD}" stroke-width="2"/>` +
      `<path d="M92 598c56 12 160 12 216 0" stroke="${o.trim || GOLD}" stroke-width="5" fill="none"/>` +
      `<path d="M80 386l28 4M292 390l28-4" stroke="${o.trim || GOLD}" stroke-width="5"/>` + buttons([172, 210, 248, 286, 324, 362, 400, 438], 200, 3.8),
    back: (o) => fabric(P.sherwani, o.c, o.pat ?? 'jacq') + `<path d="M166 126c12 9 56 9 68 0l2 16c-15 9-57 9-72 0z" fill="${o.trim || GOLD}"/><path d="M200 142v460" stroke="${darken(o.c, 0.15)}" stroke-width="1"/><path d="M92 598c56 12 160 12 216 0" stroke="${o.trim || GOLD}" stroke-width="5" fill="none"/><path d="M80 386l28 4M292 390l28-4" stroke="${o.trim || GOLD}" stroke-width="5"/>`,
    hem: 604, flare: 18, sleeve: 392,
  },
  bandhgala: {
    front: (o) => fabric(P.bandhgala, o.c, o.pat ?? 'twill') +
      `<path d="M166 126c12 9 56 9 68 0l2 16c-15 9-57 9-72 0z" fill="${darken(o.c, 0.2)}"/>` +
      `<path d="M200 146v330" stroke="${darken(o.c, 0.35)}" stroke-width="1.6"/><path d="M138 400h34M228 400h34M232 230h26" stroke="${darken(o.c, 0.4)}" stroke-width="2.4"/>` +
      `<path d="M234 222l18-2 6 12-22 2z" fill="${o.square || '#EFE6D2'}"/>` + buttons([176, 226, 276, 326, 376], 200, 4, o.btn || GOLD),
    back: (o) => fabric(P.bandhgala, o.c, o.pat ?? 'twill') + `<path d="M166 126c12 9 56 9 68 0l2 16c-15 9-57 9-72 0z" fill="${darken(o.c, 0.2)}"/><path d="M200 142v334M200 400v76" stroke="${darken(o.c, 0.25)}" stroke-width="1.2"/>`,
    hem: 476, flare: 6, sleeve: 392,
  },
  blazer: {
    front: (o) => fabric(P.torso, o.shirt || '#F1ECE2', null) +
      `<path d="M178 132l22 30 22-30" fill="none" stroke="#d8d0c0" stroke-width="2"/>` +
      fabric(P.blazer, o.c, o.pat ?? 'twill') +
      `<path d="M160 132l38 118-24-40zM240 132l-38 118 24-40z" fill="${darken(o.c, 0.22)}"/>` +
      `<path d="M128 380h40M232 380h40M232 214h26" stroke="${darken(o.c, 0.4)}" stroke-width="2.4"/>` +
      `<path d="M236 206l20-2 4 10-22 2z" fill="${o.square || '#EFE6D2'}"/>` +
      buttons([300, 344], 184, 4.2, o.btn || '#3B2618') + buttons([300, 344], 216, 4.2, o.btn || '#3B2618'),
    back: (o) => fabric('M160 132c-22 4-38 11-48 22-8 14-10 34-8 58l10 126-4 152c60 18 120 18 180 0l-4-152 10-126c2-24 0-44-8-58-10-11-26-18-48-22-24 6-56 6-80 0z M122 140c-24 10-38 34-40 72l-4 176 30 4 8-142 10-74zM278 140c24 10 38 34 40 72l4 176-30 4-8-142-10-74z', o.c, o.pat ?? 'twill') +
      `<path d="M200 140v290M200 430v40" stroke="${darken(o.c, 0.25)}" stroke-width="1.2"/><path d="M164 134c20 6 52 6 72 0l2 10c-22 8-54 8-76 0z" fill="${darken(o.c, 0.2)}"/>`,
    hem: 470, flare: 6, sleeve: 392,
  },
};

const stole = (c) => fabric(P.stole, c, 'brocade') +
  `<g stroke="${darken(c, 0.25)}" stroke-width="1.4">${[274, 280, 286, 292, 298, 304].map((x, i) => `<path d="M${x} ${566 - i}v12"/>`).join('')}</g><path d="M150 160l120 268 10 126" stroke="${GOLD}" stroke-width="1.3" fill="none"/>`;

function mala(c, pendant = '#2F6B4F') {
  let s = '';
  [[250, 13], [282, 15], [314, 17]].forEach(([depth, n]) => {
    for (let k = 0; k <= n; k++) {
      const t = k / n, u = 1 - t;
      const x = u * u * 176 + 2 * u * t * 200 + t * t * 224;
      const y = u * u * 138 + 2 * u * t * depth + t * t * 138;
      s += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="3.4" fill="${c}" stroke="rgba(77,59,32,.35)" stroke-width=".6"/><circle cx="${(x - 1).toFixed(1)}" cy="${(y - 1.1).toFixed(1)}" r="1" fill="#fff" opacity=".75"/>`;
    }
  });
  return s + `<path d="M200 226c6 8 8 14 8 18a8 8 0 0 1-16 0c0-4 2-10 8-18z" fill="${pendant}" stroke="${GOLD}" stroke-width="1.2"/>`;
}

const turban = (c) => fabric(P.turban, c, 'wrap') +
  `<g fill="none" stroke="${darken(c, 0.38)}" stroke-width="3.2" stroke-linecap="round"><path d="M158 76c22-16 62-24 84-18"/><path d="M242 74c-22-16-60-22-84-16"/><path d="M157 60c20-18 58-26 82-16"/><path d="M240 50c-20-16-54-20-78-10"/><path d="M164 40c18-14 46-18 68-10"/></g>` +
  `<path d="M201 50c-4-18 4-34 14-42-6 14-8 28-11 42z" fill="#EADBB4"/><circle cx="200" cy="54" r="6" fill="${GOLD}" stroke="${GOLD_D}"/><circle cx="200" cy="54" r="2.6" fill="#7A2433"/>`;

const head = `<path d="M184 104l2 28h28l2-28z" fill="url(#form)"/><ellipse cx="200" cy="74" rx="32" ry="40" fill="url(#form)"/>`;
const shoes = (kind, c) => `<path d="${kind === 'loafer' ? P.loafer : P.mojari}" fill="${c}"/><path d="${kind === 'loafer' ? P.loafer : P.mojari}" fill="url(#shade)"/>` +
  (kind === 'loafer' ? `<path d="M156 624h34M210 624h34" stroke="${darken(c, 0.35)}" stroke-width="1.4"/>` : `<path d="M146 632c-6-4-6-10 0-12M254 632c6-4 6-10 0-12" stroke="${GOLD}" stroke-width="2" fill="none"/><circle cx="178" cy="624" r="2" fill="${GOLD}"/><circle cx="222" cy="624" r="2" fill="${GOLD}"/>`);

const svg = (vb, w, h, body, label) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${w}" height="${h}" role="img" aria-label="${label}">${DEFS}${body}</svg>\n`;

/* ------------------------------------------------------------------ costumes */
// one entry per garment that can hang on the rail or appear as a runway piece
const C = {
  'bundi-teal': { type: 'bundi', c: '#1F5E5B', name: 'Teal Silken Bird', sub: 'Silk bundi, embroidered birds', price: 140 },
  'bundi-wine': { type: 'bundi', c: '#6B1F2E', pat: 'raga', name: 'Wine Forest Raga', sub: 'Embroidered silk bundi', price: 185 },
  'bundi-parrot': { type: 'bundi', c: '#4E8A3A', name: 'Parrot Green Silken Bird', sub: 'Silk bundi, embroidered birds', price: 140 },
  'bundi-pistachio': { type: 'bundi', c: '#A9BE8B', name: 'Pistachio Silken Bird', sub: 'Silk bundi, embroidered birds', price: 140 },
  'kurta-ivory': { type: 'kurta', c: '#F3ECDD', name: 'Ivory Jacquard Kurta', sub: 'Jacquard, mandarin collar', price: 160 },
  'kurta-champagne': { type: 'kurta', c: '#E6D5B3', name: 'Champagne Kurta', sub: 'Raw silk, mandarin collar', price: 170 },
  'kurta-blush': { type: 'kurta', c: '#E9CFC4', name: 'Blush Kurta', sub: 'Cotton silk, mandarin collar', price: 160 },
  'kurta-sage': { type: 'kurta', c: '#C9CDB4', name: 'Sage Linen Kurta', sub: 'Linen, mandarin collar', price: 150 },
  'sherwani-ivory': { type: 'sherwani', c: '#EFE4CC', name: 'Ivory Wedding Sherwani', sub: 'Jacquard with zari trim', price: 650 },
  'sherwani-maroon': { type: 'sherwani', c: '#5E1A27', pat: 'velvet', trim: '#C9A962', name: 'Maroon Velvet Sherwani', sub: 'Velvet with zari trim', price: 720 },
  'bandhgala-midnight': { type: 'bandhgala', c: '#22293B', name: 'Midnight Bandhgala', sub: 'Wool, closed collar', price: 480 },
  'blazer-tobacco': { type: 'blazer', c: '#6B4A2E', name: 'Tobacco Double-Breasted Blazer', sub: 'Wool flannel, peak lapel', price: 420 },
};
const A = { // accessories: runway pieces with their own thumbnail only
  'pagri-saffron': { name: 'Saffron Pagri', sub: 'Hand-tied, with sarpech', price: 60, art: () => head + turban('#D98A2B'), vb: '110 0 180 225' },
  'pagri-rose': { name: 'Rose Pagri', sub: 'Hand-tied, with sarpech', price: 60, art: () => head + turban('#C76B7A'), vb: '110 0 180 225' },
  'pagri-ivory': { name: 'Ivory Pagri', sub: 'Hand-tied, with sarpech', price: 60, art: () => head + turban('#EFE6D2'), vb: '110 0 180 225' },
  'stole-gold': { name: 'Gold Brocade Stole', sub: 'Silk brocade, hand-knotted fringe', price: 95, art: () => flatStole('#C9A962'), vb: '80 40 240 300' },
  'stole-maroon': { name: 'Maroon Brocade Stole', sub: 'Silk brocade, hand-knotted fringe', price: 95, art: () => flatStole('#7A2433'), vb: '80 40 240 300' },
  'mala-pearl': { name: 'Pearl Mala', sub: 'Three strands, emerald drop', price: 120, art: () => `<path d="${P.torso}" fill="url(#form)"/>` + head + mala('#F2EBDD'), vb: '120 100 160 200' },
  'trousers-stone': { name: 'Stone Trousers', sub: 'Wool, pleated', price: 140, art: () => `<path d="M156 300h88l-6 320h-32l-6-240-6 240h-32z" fill="#CBBFA8"/><path d="M156 300h88l-6 320h-32l-6-240-6 240h-32z" fill="url(#shade)"/><path d="M156 300h88v14h-88z" fill="#B8AA90"/><path d="M178 318l2 300M222 318l-2 300" stroke="#B3A68D" stroke-width="1"/>`, vb: '64 290 272 340' },
  'loafers-brown': { name: 'Italian Leather Loafers', sub: 'Hand-burnished calf', price: 180, art: () => sideShoe('#5A3A22', 120, false) + sideShoe('#5A3A22', 220, false), vb: '20 40 260 325' },
  'mojari-gold': { name: 'Gold Mojari', sub: 'Embroidered leather', price: 110, art: () => sideShoe('#C9A962', 120, true) + sideShoe('#C9A962', 220, true), vb: '20 40 260 325' },
};
function flatStole(c) {
  const d = 'M170 60h60l6 270h-72z';
  return fabric(d, c, 'brocade') + `<path d="M190 60l-4 270M212 60l2 270" stroke="${darken(c, 0.15)}" stroke-width="1"/>` +
    `<g stroke="${darken(c, 0.3)}" stroke-width="1.6">${Array.from({ length: 12 }, (_, i) => `<path d="M${167 + i * 6} 330v14"/>`).join('')}</g>`;
}
function sideShoe(c, y, curl) {
  const d = `M40 ${y}c0-20 30-30 70-28 40 2 80 8 110 20 ${curl ? '20 6 30-2 38-12 4 20-8 40-28 42' : '20 6 30 14 30 22 0 6-6 8-12 8'}H60c-14 0-20-10-20-22z`;
  return `<path d="${d}" fill="${c}"/><path d="${d}" fill="url(#vshade)"/><path d="M70 ${y - 6}c30-10 70-8 100 4" stroke="${curl ? '#8A6E3A' : darken(c, 0.35)}" stroke-width="2" fill="none"/>` +
    (curl ? `<circle cx="120" cy="${y + 2}" r="3" fill="#7A2433"/><circle cx="140" cy="${y + 4}" r="2" fill="#EADBB4"/>` : '');
}

const front = (k) => G[C[k].type].front(C[k]);
const back = (k) => G[C[k].type].back(C[k]);

/** Side profile of a hanging garment. */
function side(k) {
  const g = G[C[k].type], c = C[k].c, pat = C[k].pat ?? (C[k].type === 'bundi' ? 'birds' : C[k].type === 'kurta' || C[k].type === 'sherwani' ? 'jacq' : 'twill');
  const f = g.flare, h = g.hem;
  const body = `M200 128c-12 0-20 4-24 12-6 30-6 90-6 160l${-f} ${h - 300}h${62 + 2 * f}l${-f} ${-(h - 300)}c0-70 0-130-6-160-4-8-14-12-26-12z`;
  let s = fabric(body, c, pat) + `<path d="M188 128c6 6 18 6 24 0l1 12c-8 6-18 6-26 0z" fill="${darken(c, 0.25)}"/>`;
  if (g.sleeve) {
    const sl = `M186 146c-10 14-8 54-6 104l4 ${g.sleeve - 250}h24l4 ${-(g.sleeve - 250)}c2-50 0-90-6-104-6-6-14-6-20 0z`;
    s += fabric(sl, darken(c, 0.06), pat) + `<path d="M184 ${g.sleeve - 8}h24" stroke="${C[k].trim || darken(c, 0.25)}" stroke-width="3"/>`;
  }
  return s + `<path d="M228 150v${h - 160}" stroke="${darken(c, 0.25)}" stroke-width="1"/>`;
}

const hanger = `<rect x="197" y="0" width="6" height="108" fill="url(#rod)"/><path d="M184 102h32v22c0 8-32 8-32 0z" fill="url(#wood)"/>`;
const neckInside = (k) => `<ellipse cx="200" cy="134" rx="15" ry="5" fill="${darken(C[k].c, 0.45)}"/>`;

/** Runway figure: form, legs and shoes, then the outfit layers. */
function figure(L) {
  const legs = L.bottom === 'trousers' ? P.trousers : P.churidar;
  let s = `<path d="${P.arms}" fill="url(#form)"/>${head}` +
    fabric(legs, L.legs, null) + (L.bottom === 'churidar' ? `<g stroke="${darken(L.legs, 0.2)}" stroke-width="1.2">${[598, 604, 610].map((y) => `<path d="M170 ${y}h26M206 ${y}h24"/>`).join('')}</g>` : '') +
    shoes(L.shoes, L.shoeC);
  for (const k of L.wear) s += front(k);
  if (L.mala) s += mala(L.mala);
  if (L.stole) s += stole(L.stole);
  if (L.turban) s += turban(L.turban);
  return s;
}

/* ------------------------------------------------------------------ looks (runway) */
// pins: [x, y] in garment space; converted to % of the 360 x 640 figure (viewBox 20 0 360 640)
const LOOKS = [
  { name: 'Silken Teal', wear: ['kurta-ivory', 'bundi-teal'], turban: '#D98A2B', legs: '#EFE6D2', bottom: 'churidar', shoes: 'mojari', shoeC: '#C9A962',
    pieces: [['bundi-teal', [222, 290]], ['kurta-ivory', [176, 540]], ['pagri-saffron', [200, 40]]] },
  { name: 'Forest Raga', wear: ['kurta-champagne', 'bundi-wine'], mala: '#F2EBDD', stole: '#C9A962', legs: '#E6D5B3', bottom: 'churidar', shoes: 'mojari', shoeC: '#C9A962',
    pieces: [['bundi-wine', [168, 330]], ['stole-gold', [262, 470]], ['mala-pearl', [200, 238]]] },
  { name: 'The Wedding Sherwani', wear: ['sherwani-ivory'], mala: '#F2EBDD', turban: '#C76B7A', legs: '#EFE6D2', bottom: 'churidar', shoes: 'mojari', shoeC: '#C9A962',
    pieces: [['sherwani-ivory', [236, 420]], ['pagri-rose', [200, 40]], ['mala-pearl', [200, 238]]] },
  { name: 'Sartorial West', wear: ['blazer-tobacco'], legs: '#CBBFA8', bottom: 'trousers', shoes: 'loafer', shoeC: '#5A3A22',
    pieces: [['blazer-tobacco', [240, 300]], ['trousers-stone', [182, 540]], ['loafers-brown', [176, 628]]] },
  { name: 'Midnight Bandhgala', wear: ['bandhgala-midnight'], turban: '#EFE6D2', legs: '#EFE6D2', bottom: 'trousers', shoes: 'mojari', shoeC: '#C9A962',
    pieces: [['bandhgala-midnight', [240, 320]], ['pagri-ivory', [200, 40]], ['mojari-gold', [222, 628]]] },
  { name: 'Pistachio Garden', wear: ['kurta-blush', 'bundi-pistachio'], stole: '#7A2433', legs: '#E9CFC4', bottom: 'churidar', shoes: 'mojari', shoeC: '#C9A962',
    pieces: [['bundi-pistachio', [168, 330]], ['kurta-blush', [140, 560]], ['stole-maroon', [262, 470]]] },
];

// rail order (15 hangers, like the original rail)
const RAIL = ['bundi-teal', 'sherwani-ivory', 'blazer-tobacco', 'bundi-wine', 'kurta-ivory', 'bandhgala-midnight', 'bundi-parrot', 'sherwani-maroon',
  'bundi-pistachio', 'kurta-sage', 'kurta-champagne', 'bundi-teal', 'sherwani-ivory', 'bandhgala-midnight', 'kurta-blush'];

/* ------------------------------------------------------------------ write assets */
const files = {};
const put = (name, content) => { fs.writeFileSync(path.join(OUT, name), content); files[name] = URL_BASE + name; return URL_BASE + name; };
const DIM = { front: [800, 1550], side: [450, 1550], fig: [1080, 1920], thumb: [800, 1000] };
const THUMB_VB = { kurta: '0 115 400 500', sherwani: '0 115 400 500', bundi: '60 110 280 350', bandhgala: '40 105 320 400', blazer: '40 105 320 400' };

for (const k of Object.keys(C)) {
  const n = C[k].name;
  put(`${k}-front.svg`, svg('20 0 360 620', ...DIM.front, hanger + neckInside(k) + front(k), `${n}, front`));
  put(`${k}-back.svg`, svg('20 0 360 620', ...DIM.front, hanger + back(k), `${n}, back`));
  put(`${k}-side.svg`, svg('110 0 180 620', ...DIM.side, hanger + side(k), `${n}, side`));
  put(`${k}-thumb.svg`, svg(THUMB_VB[C[k].type], ...DIM.thumb, front(k), n));
}
for (const k of Object.keys(A)) put(`${k}-thumb.svg`, svg(A[k].vb, ...DIM.thumb, A[k].art(), A[k].name));
LOOKS.forEach((L, i) => put(`look-${i + 1}.svg`, svg('20 0 360 640', ...DIM.fig, figure(L), L.name)));
console.log('assets:', Object.keys(files).length);

/* ------------------------------------------------------------------ section data */
const gbp = (n) => '£' + n.toFixed(2);
const item = (k) => C[k] || A[k];
const runwayData = {
  title: 'The Singarajah Edit',
  sub: 'Six looks from the house: silk bundis, wedding sherwanis and Western tailoring, walked in order.',
  looks: LOOKS.map((L, i) => {
    const pieces = L.pieces.map(([k, [x, y]]) => ({
      name: item(k).name, price: gbp(item(k).price), thumb: URL_BASE + k + '-thumb.svg',
      left: (((x - 20) / 360) * 100).toFixed(0) + '%', top: ((y / 640) * 100).toFixed(0) + '%',
    }));
    const total = L.pieces.reduce((s, [k]) => s + item(k).price, 0);
    return { name: L.name, img: URL_BASE + `look-${i + 1}.svg`, pieces, total: gbp(total), bundle: gbp(total * 0.9) };
  }),
};
const railData = {
  cap: 'The Singarajah rail', capDim: 'Hand-finished in London',
  corner: 'Silk, jacquard and velvet. Cut to measure. Made to be handed down.',
  cta: 'Style it in the dressing room',
  items: RAIL.map((k) => ({
    name: C[k].name, sub: C[k].sub, price: gbp(C[k].price), tag: '£' + C[k].price,
    side: URL_BASE + k + '-side.svg', front: URL_BASE + k + '-front.svg', back: URL_BASE + k + '-back.svg',
  })),
  dims: { front: DIM.front, side: DIM.side },
};

/* ------------------------------------------------------------------ section transforms (run in the browser) */
function transformRunway(html, D) {
  const doc = new DOMParser().parseFromString('<body>' + html, 'text/html');
  const sec = doc.querySelector('runway-section');
  const $$ = (s, el = sec) => [...el.querySelectorAll(s)];
  const setImg = (img, src, alt) => { img.setAttribute('src', src); img.removeAttribute('srcset'); if (alt != null) img.setAttribute('alt', alt); };
  sec.setAttribute('style', sec.getAttribute('style')
    .replace(/--rw-c-stage:[^;]+;/, '--rw-c-stage: #2B2017;').replace(/--rw-c-panel:[^;]+;/, '--rw-c-panel: #2B2017;')
    .replace(/--rw-c-text:[^;]+;/, '--rw-c-text: #FBFAF8;').replace(/--rw-c-muted:[^;]+;/, '--rw-c-muted: #D6C5A1;')
    .replace(/--rw-c-accent:[^;]+;/, '--rw-c-accent: #D6C5A1;').replace(/--rw-c-on-accent:[^;]+;/, '--rw-c-on-accent: #2B2017;')
    .replace(/--rw-c-line:[^;]+;/, '--rw-c-line: #4D3B20;').replace(/--rw-card:[^;]+;/, '--rw-card: #231A12;'));
  sec.querySelector('.rw__title').textContent = D.title;
  sec.querySelector('.rw__sub').textContent = D.sub;
  sec.querySelector('[data-rw-stage]')?.setAttribute('aria-label', D.title + ' — use arrow keys or swipe to change look');
  // look images: each look has its own photo, so map photo file -> look index from the heroes
  const fileOf = (u) => (u || '').split('?')[0].split('/').pop();
  const lookOfFile = {};
  $$('[data-rw-hero]').forEach((h) => { lookOfFile[fileOf(h.querySelector('.rw__art img').getAttribute('src'))] = +h.dataset.index; });
  $$('img').forEach((img) => {
    const i = lookOfFile[fileOf(img.getAttribute('src'))];
    if (i !== undefined && img.closest('.rw__art')) setImg(img, D.looks[i].img, D.looks[i].name);
  });
  $$('[data-rw-model]').forEach((m) => {
    const L = D.looks[+m.dataset.index];
    m.querySelector('.rw__hit')?.setAttribute('aria-label', `Look ${+m.dataset.index + 1}: ${L.name}`);
  });
  $$('[data-rw-hero]').forEach((h) => {
    const i = +h.dataset.index, L = D.looks[i];
    h.dataset.name = L.name; h.dataset.label = `Look ${i + 1}: ${L.name}`; h.dataset.probe = L.img;
    h.querySelector('[data-rw-zoom]')?.setAttribute('aria-label', 'View look: ' + L.name);
    h.querySelectorAll('[data-rw-pin]').forEach((p) => {
      const pc = L.pieces[+p.dataset.rwPin - 1];
      if (!pc) return p.remove();
      p.dataset.tip = pc.name; p.setAttribute('aria-label', `${p.dataset.rwPin}: ${pc.name}`);
      p.style.left = pc.left; p.style.top = pc.top;
    });
  });
  $$('[data-rw-tick]').forEach((t) => {
    const i = +t.dataset.rwTick, L = D.looks[i];
    t.setAttribute('aria-label', `Look ${i + 1}: ${L.name}`);
    const n = t.querySelector('.rw__tick-name'); if (n) n.textContent = '  ' + L.name;
  });
  $$('[data-rw-panel]').forEach((panel) => {
    const L = D.looks[+panel.dataset.rwPanel];
    const mh = panel.querySelector('.rw__mhead-title'); if (mh) mh.textContent = L.name;
    panel.querySelectorAll('.rw__item').forEach((it) => {
      const pc = L.pieces[+it.dataset.rwCard - 1];
      if (!pc) return it.remove();
      it.dataset.title = pc.name;
      it.querySelector('.rw__tag')?.remove();
      it.querySelectorAll('a').forEach((a) => a.setAttribute('href', '#sg-dress'));
      const mi = it.querySelector('.rw__media img'); if (mi) setImg(mi, pc.thumb, pc.name);
      const nm = it.querySelector('.rw__name'); if (nm) nm.textContent = pc.name;
      const pr = it.querySelector('.rw__price'); if (pr) pr.innerHTML = `<span>${pc.price}</span>`;
      const add = it.querySelector('[data-rw-add]');
      if (add) { add.setAttribute('aria-label', 'Add to bag: ' + pc.name); add.dataset.addedLabel = 'Added to bag: ' + pc.name; }
      const pt = it.querySelector('.rw__picker-thumb img'); if (pt) setImg(pt, pc.thumb, '');
      const ptt = it.querySelector('.rw__picker-title'); if (ptt) ptt.textContent = pc.name;
      const ptp = it.querySelector('.rw__picker-price'); if (ptp) ptp.textContent = pc.price;
      const sr = it.querySelector('[data-rw-confirm] .rw__sr'); if (sr) sr.textContent = ' — ' + pc.name;
      const vj = it.querySelector('[data-rw-variants]'); if (vj) vj.textContent = '[]';  // costumes are not store products
    });
    const n = panel.querySelector('.rw__bundle-note'); if (n) n.textContent = `${L.pieces.length} pieces, made to measure`;
    const bp = panel.querySelector('.rw__bundle-price'); if (bp) bp.innerHTML = `<s>${L.total}</s>\n<strong>${L.bundle}</strong>`;
    const cm = panel.querySelector('.rw__cta-m'); if (cm) cm.textContent = 'Full look — ' + L.bundle;
    panel.querySelector('.rw__label') && (panel.querySelector('.rw__label').textContent = `${L.pieces.length} pieces`);
  });
  const hint = sec.querySelector('.rw__lb-hint'); if (hint) hint.textContent = 'Tap a dot to see the piece';
  return doc.body.innerHTML;
}

function transformRail(html, D) {
  const doc = new DOMParser().parseFromString('<body>' + html, 'text/html');
  const sec = doc.querySelector('section.sr-sec');
  sec.setAttribute('style', sec.getAttribute('style')
    .replace(/--sr-bg:[^;]+/, '--sr-bg:#3A2817').replace(/--sr-txt:[^;]+/, '--sr-txt:#FBFAF8').replace(/--sr-acc:[^;]+/, '--sr-acc:#D6C5A1')
    .replace(/--sr-c-cap:[^;]+/, '--sr-c-cap:#D6C5A1').replace(/--sr-c-hint:[^;]+/, '--sr-c-hint:#D6C5A1')
    .replace(/--sr-ov:[^;]+/, '--sr-ov:0')
    .replace(/--sr-focus-bg:[^;]+/, '--sr-focus-bg:rgba(251, 250, 248, 0.97)').replace(/--sr-fbg-solid:[^;]+/, '--sr-fbg-solid:#FBFAF8')
    .replace(/--sr-ftxt:[^;]+/, '--sr-ftxt:#4D3B20').replace(/--sr-fbtn-bg:[^;]+/, '--sr-fbtn-bg:#5E5746').replace(/--sr-flink:[^;]+/, '--sr-flink:#5E5746')
    .replace(/--sr-b-ptx:[^;]+/, '--sr-b-ptx:#3A2817').replace(/--sr-b-shtx:[^;]+/, '--sr-b-shtx:#3A2817'));
  const cap = sec.querySelectorAll('.sr-railcap > span');
  if (cap[0]) cap[0].textContent = D.cap;
  const dim = sec.querySelector('.sr-railcap-dim'); if (dim) dim.textContent = D.capDim;
  const corner = sec.querySelector('.sr-corner-h'); if (corner) corner.textContent = D.corner;
  const cta = sec.querySelector('.sr-cta'); if (cta) { cta.setAttribute('href', '#sg-dress'); cta.querySelector('span').textContent = D.cta; }
  const items = [...sec.querySelectorAll('[data-sr-item]')];
  items.forEach((it, i) => {
    const c = D.items[i];
    if (!c) return it.remove();
    it.setAttribute('aria-label', c.name);
    it.dataset.name = c.name; it.dataset.sub = c.sub; it.dataset.price = c.price;
    it.dataset.btnLabel = 'Style it'; it.dataset.btnUrl = '#sg-dress'; it.dataset.btnTarget = '_self';
    const views = { 0: ['side', c.side, D.dims.side], 1: ['front', c.front, D.dims.front], '-1': ['back', c.back, D.dims.front] };
    it.querySelectorAll('.sr-view').forEach((v) => {
      const [label, url, [w, h]] = views[v.dataset.srPos];
      const img = v.querySelector('img');
      if (img.hasAttribute('src')) img.setAttribute('src', url);
      if (img.hasAttribute('data-hi')) img.setAttribute('data-hi', url);
      img.setAttribute('width', w); img.setAttribute('height', h); img.setAttribute('alt', `${c.name} – ${label}`);
    });
    it.querySelectorAll('.sr-tag-face').forEach((t) => (t.textContent = c.tag));
    const j = it.querySelector('[data-sr-json]'); if (j) j.textContent = '{"options":[],"variants":[]}';
  });
  const focus = doc.querySelector('[data-sr-focus]'); if (focus) focus.dataset.tView = 'Style it in the dressing room';
  return doc.body.innerHTML;
}

/* ------------------------------------------------------------------ run */
const raw = (f) => fs.readFileSync(path.join(ROOT, '_raw', f), 'utf8');
const between = (s, a, b) => { const i = s.indexOf(a); if (i < 0) throw new Error('marker not found: ' + a); const j = s.indexOf(b, i); return s.slice(i, j); };
const runwayHtml = between(raw('pages__runway.html'), '<section id="shopify-section-template--28035983671601__the_runway_wdM8BG"', '<div id="shopify-section-template--28035983671601__divider_fJq4eC"');
const railHtml = between(raw('pages__scene-rail.html'), '<div id="shopify-section-template--27959078158641__scene_rail_4VA8M9"', '</main>');

const tgt = await (await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(tgt.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0; const pending = new Map();
ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } });
const send = (method, params) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
async function run(fn, html, data) {
  const r = await send('Runtime.evaluate', { expression: `(${fn})(${JSON.stringify(html)}, ${JSON.stringify(data)})`, returnByValue: true });
  if (r.result.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text);
  return r.result.result.value;
}
const head_ = '<!-- Generated by tools/build_singarajah.mjs from the captured section. Do not edit by hand. -->\n';
fs.writeFileSync(path.join(SG, 'runway.html'), head_ + await run(transformRunway, runwayHtml, runwayData));
fs.writeFileSync(path.join(SG, 'rail.html'), head_ + await run(transformRail, railHtml, railData));
await fetch(`http://127.0.0.1:${PORT}/json/close/${tgt.id}`);
console.log('wrote runway.html and rail.html');
process.exit(0);
