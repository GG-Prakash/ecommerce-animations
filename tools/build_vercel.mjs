// Vercel build: copies cdn/, _ext/ and _mock/ into public/ so Vercel serves them as static files.
// JS and CSS get the same storefront-URL rewriting that serve.mjs applies when it serves them locally.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { rewriteUrls } from '../serve.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'public');
const REWRITE = new Set(['.js', '.mjs', '.css']);

fs.rmSync(OUT, { recursive: true, force: true });
let files = 0;
function copy(rel) {
  const src = path.join(ROOT, rel);
  if (fs.statSync(src).isDirectory()) {
    for (const name of fs.readdirSync(src)) copy(path.join(rel, name));
    return;
  }
  if (rel.startsWith(path.join('_mock', 'r') + path.sep) || rel === path.join('_mock', 'index.json')) return; // recordings: function only
  const dst = path.join(OUT, rel);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  if (REWRITE.has(path.extname(rel).toLowerCase())) fs.writeFileSync(dst, rewriteUrls(fs.readFileSync(src, 'utf8')));
  else fs.copyFileSync(src, dst);
  files++;
}
for (const dir of ['cdn', '_ext', '_mock']) copy(dir);
console.log(`public/: ${files} static files`);
