// Minimal CDP driver: node cdp.mjs <script.json>
// script: {port, viewport:{w,h}, cookies?:[...], steps:[{nav}|{eval}|{wait}|{shot:"file"}|{click:"selector"}|{type:[sel,text]}|{scroll:y}]}
import fs from 'node:fs';
const cfg = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const port = cfg.port || 9333;
const tgt = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
const ws = new WebSocket(tgt.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r, { once: true }));
let id = 0; const pending = new Map(); const logs = [];
ws.addEventListener('message', (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); return; }
  if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type))
    logs.push(`[console.${m.params.type}] ` + m.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300));
  if (m.method === 'Runtime.exceptionThrown') logs.push('[exception] ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 400));
  if (m.method === 'Network.loadingFailed' && !m.params.canceled) logs.push('[netfail] ' + m.params.errorText + ' ' + (reqs.get(m.params.requestId) || ''));
  if (m.method === 'Network.requestWillBeSent') reqs.set(m.params.requestId, m.params.request.url);
  if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) logs.push('[http ' + m.params.response.status + '] ' + m.params.response.url);
});
const reqs = new Map();
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await send('Runtime.enable'); await send('Network.enable'); await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width: cfg.viewport?.w || 1440, height: cfg.viewport?.h || 900, deviceScaleFactor: 1, mobile: !!cfg.mobile });
for (const c of cfg.cookies || []) await send('Network.setCookie', c);
const evaluate = async (expr) => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  return r.result?.exceptionDetails ? 'EXC: ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text) : r.result?.result?.value;
};
const out = [];
for (const s of cfg.steps) {
  if (s.nav) { await send('Page.navigate', { url: s.nav }); await sleep(s.wait ?? 2500); out.push('nav ' + s.nav); }
  else if (s.wait) await sleep(s.wait);
  else if (s.eval) out.push((s.label || 'eval') + ': ' + JSON.stringify(await evaluate(s.eval)));
  else if (s.click) out.push('click ' + s.click + ': ' + JSON.stringify(await evaluate(`(()=>{const e=document.querySelector(${JSON.stringify(s.click)});if(!e)return 'NOT FOUND';e.scrollIntoView({block:'center'});e.click();return 'ok'})()`)));
  else if (s.scroll != null) { await evaluate(`window.scrollTo(0, ${s.scroll})`); await sleep(s.after ?? 800); }
  else if (s.shot) {
    const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: !!s.full });
    fs.writeFileSync(s.shot, Buffer.from(r.result.data, 'base64')); out.push('shot ' + s.shot);
  }
}
console.log(out.join('\n'));
console.log('--- logs (' + logs.length + ')');
console.log([...new Set(logs)].slice(0, 60).join('\n'));
await fetch(`http://127.0.0.1:${port}/json/close/${tgt.id}`);
process.exit(0);
